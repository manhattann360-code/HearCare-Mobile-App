package tz.hearcare.audioguard

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioAttributes
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.AudioTrack
import android.media.MediaRecorder
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

class StereoToneOptions : Record {
  @Field
  val frequency: Double = 1000.0

  @Field
  val amplitude: Double = 0.05

  @Field
  val ear: String = "left"

  @Field
  val pulses: Int = 3

  @Field
  val pulseMs: Int = 200

  @Field
  val gapMs: Int = 120

  @Field
  val rampMs: Int = 20
}

class HearCareAudioGuardModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private val audioManager: AudioManager
    get() = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager

  private val meterLock = Any()
  private val isMetering = AtomicBoolean(false)
  private var audioRecord: AudioRecord? = null
  private var meterThread: Thread? = null

  private val toneLock = Any()
  private val toneGeneration = AtomicInteger(0)
  private var activeTrack: AudioTrack? = null

  private var deviceCallback: AudioDeviceCallback? = null
  private var lastRouteSnapshot: Map<String, Any?>? = null

  override fun definition() = ModuleDefinition {
    Name("HearCareAudioGuard")

    Events("onAudioRouteChange", "onNoiseSample")

    OnCreate {
      registerRouteCallback()
    }

    OnDestroy {
      unregisterRouteCallback()
      stopNoiseMeterInternal()
      stopToneInternal()
    }

    AsyncFunction("getAudioRouteAsync") {
      inspectOutputRoute()
    }

    AsyncFunction("startNoiseMeterAsync") {
      startNoiseMeterInternal()
    }

    AsyncFunction("stopNoiseMeterAsync") {
      stopNoiseMeterInternal()
    }

    AsyncFunction("playStereoToneAsync") { options: StereoToneOptions ->
      playStereoToneInternal(options)
    }

    AsyncFunction("stopToneAsync") {
      stopToneInternal()
    }
  }

  private fun inspectOutputRoute(): Map<String, Any?> {
    val devices = audioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
    var btDevice: AudioDeviceInfo? = null
    var wiredDevice: AudioDeviceInfo? = null

    for (device in devices) {
      val t = device.type
      val isBleHeadset =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
          (t == AudioDeviceInfo.TYPE_BLE_HEADSET || t == AudioDeviceInfo.TYPE_BLE_BROADCAST)
      val isBluetoothOutput =
        t == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
          t == AudioDeviceInfo.TYPE_HEARING_AID ||
          isBleHeadset

      val isUsbHeadset =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
          t == AudioDeviceInfo.TYPE_USB_HEADSET
      val isWiredOutput =
        t == AudioDeviceInfo.TYPE_WIRED_HEADSET ||
          t == AudioDeviceInfo.TYPE_WIRED_HEADPHONES ||
          isUsbHeadset ||
          t == AudioDeviceInfo.TYPE_USB_DEVICE

      if (isBluetoothOutput && btDevice == null) {
        btDevice = device
      } else if (isWiredOutput && wiredDevice == null) {
        wiredDevice = device
      }
    }

    return when {
      btDevice != null -> mapOf(
        "connected" to true,
        "routeType" to "bluetooth",
        "deviceName" to btDevice.productName?.toString()
      )
      wiredDevice != null -> mapOf(
        "connected" to true,
        "routeType" to "wired",
        "deviceName" to wiredDevice.productName?.toString()
      )
      else -> mapOf(
        "connected" to false,
        "routeType" to "speaker",
        "deviceName" to null
      )
    }
  }

  private fun emitRouteIfChanged(force: Boolean = false) {
    val snapshot = inspectOutputRoute()
    if (force || snapshot != lastRouteSnapshot) {
      lastRouteSnapshot = snapshot
      try {
        sendEvent("onAudioRouteChange", snapshot)
      } catch (_: Throwable) {
        // Ignore if JS runtime is torn down
      }
    }
  }

  private fun registerRouteCallback() {
    if (deviceCallback != null) return
    val callback = object : AudioDeviceCallback() {
      override fun onAudioDevicesAdded(addedDevices: Array<out AudioDeviceInfo>?) {
        emitRouteIfChanged()
      }

      override fun onAudioDevicesRemoved(removedDevices: Array<out AudioDeviceInfo>?) {
        emitRouteIfChanged()
      }
    }
    deviceCallback = callback
    audioManager.registerAudioDeviceCallback(callback, Handler(Looper.getMainLooper()))
    lastRouteSnapshot = inspectOutputRoute()
  }

  private fun unregisterRouteCallback() {
    val cb = deviceCallback ?: return
    deviceCallback = null
    try {
      audioManager.unregisterAudioDeviceCallback(cb)
    } catch (_: Throwable) {
      // Ignore cleanup errors
    }
  }

  private fun findBuiltInMic(): AudioDeviceInfo? {
    val inputs = audioManager.getDevices(AudioManager.GET_DEVICES_INPUTS)
    return inputs.firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_MIC }
  }

  private fun startNoiseMeterInternal() {
    val granted = ContextCompat.checkSelfPermission(
      context,
      Manifest.permission.RECORD_AUDIO
    ) == PackageManager.PERMISSION_GRANTED
    if (!granted) {
      throw CodedException("E_MISSING_PERMISSION", "Microphone permission denied", null)
    }

    synchronized(meterLock) {
      stopNoiseMeterLocked()

      // Ensure Bluetooth SCO call mode is disabled so Bluetooth earpods stay in A2DP stereo
      try {
        audioManager.stopBluetoothSco()
        @Suppress("DEPRECATION")
        audioManager.isBluetoothScoOn = false
      } catch (_: Throwable) {
        // Ignore if SCO was not active
      }

      val sampleRate = 44100
      val minBuf = AudioRecord.getMinBufferSize(
        sampleRate,
        AudioFormat.CHANNEL_IN_MONO,
        AudioFormat.ENCODING_PCM_16BIT
      )
      val bufferSize = max(if (minBuf > 0) minBuf else 4096, 4096 * 2)

      var recorder = createRecorder(MediaRecorder.AudioSource.MIC, sampleRate, bufferSize)
      if (recorder == null) {
        recorder = createRecorder(MediaRecorder.AudioSource.DEFAULT, sampleRate, bufferSize)
      }
      if (recorder == null) {
        throw CodedException("E_AUDIO_RECORDER", "Unable to initialize phone microphone", null)
      }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
        findBuiltInMic()?.let { builtIn ->
          try {
            recorder.setPreferredDevice(builtIn)
          } catch (_: Throwable) {
            // Best-effort device preference
          }
        }
      }

      try {
        recorder.startRecording()
      } catch (e: Throwable) {
        try {
          recorder.release()
        } catch (_: Throwable) {
        }
        throw CodedException("E_AUDIO_RECORDER", "Failed to start microphone metering", e)
      }

      audioRecord = recorder
      isMetering.set(true)

      val windowTargetSamples = (sampleRate * 0.18).toInt() // ~180 ms RMS window
      val thread = Thread({
        val chunk = ShortArray(1024)
        var sumSq = 0.0
        var count = 0

        while (isMetering.get()) {
          val read = try {
            recorder.read(chunk, 0, chunk.size)
          } catch (_: Throwable) {
            -1
          }

          if (read > 0) {
            for (i in 0 until read) {
              val s = chunk[i].toDouble()
              sumSq += s * s
            }
            count += read

            if (count >= windowTargetSamples) {
              val rms = sqrt(sumSq / count.toDouble()) / 32767.0
              val dbfs = if (rms <= 1e-8) {
                -160.0
              } else {
                (20.0 * log10(rms)).coerceIn(-160.0, 0.0)
              }
              try {
                sendEvent(
                  "onNoiseSample",
                  mapOf(
                    "dbfs" to dbfs,
                    "rms" to rms,
                    "inputType" to "MicrophoneBuiltIn"
                  )
                )
              } catch (_: Throwable) {
                // Ignore if bridge disconnected
              }
              sumSq = 0.0
              count = 0
            }
          } else if (read < 0) {
            break
          }
        }
      }, "HearCareNoiseMeter").apply {
        isDaemon = true
        start()
      }

      meterThread = thread
    }
  }

  private fun createRecorder(audioSource: Int, sampleRate: Int, bufferSize: Int): AudioRecord? {
    return try {
      val rec = AudioRecord(
        audioSource,
        sampleRate,
        AudioFormat.CHANNEL_IN_MONO,
        AudioFormat.ENCODING_PCM_16BIT,
        bufferSize
      )
      if (rec.state == AudioRecord.STATE_INITIALIZED) {
        rec
      } else {
        rec.release()
        null
      }
    } catch (_: Throwable) {
      null
    }
  }

  private fun stopNoiseMeterInternal() {
    synchronized(meterLock) {
      stopNoiseMeterLocked()
    }
  }

  private fun stopNoiseMeterLocked() {
    isMetering.set(false)
    val rec = audioRecord
    audioRecord = null
    if (rec != null) {
      try {
        rec.stop()
      } catch (_: Throwable) {
      }
      try {
        rec.release()
      } catch (_: Throwable) {
      }
    }
    val t = meterThread
    meterThread = null
    if (t != null && t !== Thread.currentThread()) {
      try {
        t.join(250)
      } catch (_: InterruptedException) {
      }
    }
  }

  private fun playStereoToneInternal(options: StereoToneOptions) {
    val myGen: Int
    synchronized(toneLock) {
      stopToneLocked()
      myGen = toneGeneration.incrementAndGet()
    }

    val sampleRate = 44100
    val pulses = max(1, options.pulses)
    val pulseMs = max(20, options.pulseMs)
    val gapMs = max(0, options.gapMs)
    val rampMs = max(1, options.rampMs)
    val freq = options.frequency.coerceIn(50.0, 16000.0)
    val amp = options.amplitude.coerceIn(0.0, 0.707)

    val pulseSamples = max(1, ((sampleRate.toLong() * pulseMs) / 1000L).toInt())
    val gapSamples = max(0, ((sampleRate.toLong() * gapMs) / 1000L).toInt())
    val rampSamples = min(
      pulseSamples / 2,
      max(1, ((sampleRate.toLong() * rampMs) / 1000L).toInt())
    )
    val totalSamples = pulses * pulseSamples + max(0, pulses - 1) * gapSamples
    val pcm = ShortArray(totalSamples * 2)
    val maxInt16 = 32767.0 * amp
    val cycleSamples = pulseSamples + gapSamples
    val leftActive = options.ear == "left" || options.ear == "both"
    val rightActive = options.ear == "right" || options.ear == "both"

    for (i in 0 until totalSamples) {
      val posInCycle = i % cycleSamples
      var sampleVal: Short = 0
      if (posInCycle < pulseSamples) {
        var envelope = 1.0
        if (posInCycle < rampSamples) {
          envelope = 0.5 * (1.0 - cos((PI * posInCycle) / rampSamples))
        } else if (posInCycle >= pulseSamples - rampSamples) {
          val tailIdx = pulseSamples - 1 - posInCycle
          envelope = 0.5 * (1.0 - cos((PI * tailIdx) / rampSamples))
        }
        val phase = (2.0 * PI * freq * posInCycle) / sampleRate
        sampleVal = (sin(phase) * envelope * maxInt16).roundToInt().toShort()
      }
      pcm[i * 2] = if (leftActive) sampleVal else 0
      pcm[i * 2 + 1] = if (rightActive) sampleVal else 0
    }

    val byteLength = pcm.size * 2
    val attrs = AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_MEDIA)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
    val format = AudioFormat.Builder()
      .setSampleRate(sampleRate)
      .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
      .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO)
      .build()

    val track = AudioTrack.Builder()
      .setAudioAttributes(attrs)
      .setAudioFormat(format)
      .setTransferMode(AudioTrack.MODE_STATIC)
      .setBufferSizeInBytes(byteLength)
      .build()

    val written = track.write(pcm, 0, pcm.size)
    if (written < 0) {
      track.release()
      throw CodedException("E_AUDIO_PLAYBACK", "Failed to write stereo tone buffer", null)
    }

    synchronized(toneLock) {
      if (myGen != toneGeneration.get()) {
        track.release()
        return
      }
      activeTrack = track
      track.notificationMarkerPosition = totalSamples
      track.setPlaybackPositionUpdateListener(object : AudioTrack.OnPlaybackPositionUpdateListener {
        override fun onMarkerReached(finishedTrack: AudioTrack?) {
          synchronized(toneLock) {
            if (finishedTrack != null && activeTrack === finishedTrack) {
              activeTrack = null
              try {
                finishedTrack.stop()
              } catch (_: Throwable) {
              }
              try {
                finishedTrack.release()
              } catch (_: Throwable) {
              }
            }
          }
        }

        override fun onPeriodicNotification(track: AudioTrack?) {}
      })
      track.play()
    }
  }

  private fun stopToneInternal() {
    synchronized(toneLock) {
      stopToneLocked()
    }
  }

  private fun stopToneLocked() {
    toneGeneration.incrementAndGet()
    val track = activeTrack
    activeTrack = null
    if (track != null) {
      try {
        track.setPlaybackPositionUpdateListener(null)
      } catch (_: Throwable) {
      }
      try {
        track.setVolume(0f)
        track.pause()
        track.flush()
        track.stop()
      } catch (_: Throwable) {
      }
      try {
        track.release()
      } catch (_: Throwable) {
      }
    }
  }
}
