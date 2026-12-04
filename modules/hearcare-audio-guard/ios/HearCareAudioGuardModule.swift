import AVFoundation
import ExpoModulesCore
import Foundation

struct StereoToneOptions: Record {
  @Field var frequency: Double = 1000.0
  @Field var amplitude: Double = 0.05
  @Field var ear: String = "left"
  @Field var pulses: Int = 3
  @Field var pulseMs: Int = 200
  @Field var gapMs: Int = 120
  @Field var rampMs: Int = 20
}

public class HearCareAudioGuardModule: Module {
  private let audioQueue = DispatchQueue(label: "tz.hearcare.audioguard.queue")
  private var engine: AVAudioEngine?
  private var playerNode: AVAudioPlayerNode?
  private var isMetering = false
  private var isPlayingTone = false
  private var toneGeneration = 0
  private var routeObserver: NSObjectProtocol?
  private var configObserver: NSObjectProtocol?

  private var sumSq: Double = 0.0
  private var sampleCount: Int = 0
  private var lastRoutePayload: [String: Any?]?

  public func definition() -> ModuleDefinition {
    Name("HearCareAudioGuard")

    Events("onAudioRouteChange", "onNoiseSample")

    OnCreate {
      self.registerObservers()
    }

    OnDestroy {
      self.unregisterObservers()
      self.audioQueue.sync {
        self.stopToneLocked()
        self.stopNoiseMeterLocked()
      }
    }

    AsyncFunction("getAudioRouteAsync") { () -> [String: Any?] in
      return self.inspectOutputRoute()
    }

    AsyncFunction("startNoiseMeterAsync") { () in
      try self.audioQueue.sync {
        try self.startNoiseMeterLocked()
      }
    }

    AsyncFunction("stopNoiseMeterAsync") { () in
      self.audioQueue.sync {
        self.stopNoiseMeterLocked()
      }
    }

    AsyncFunction("playStereoToneAsync") { (options: StereoToneOptions) in
      try self.audioQueue.sync {
        try self.playStereoToneLocked(options: options)
      }
    }

    AsyncFunction("stopToneAsync") { () in
      self.audioQueue.sync {
        self.stopToneLocked()
      }
    }
  }

  private func inspectOutputRoute() -> [String: Any?] {
    let outputs = AVAudioSession.sharedInstance().currentRoute.outputs

    for out in outputs {
      let port = out.portType
      if port == .bluetoothA2DP || port == .bluetoothLE || port == .bluetoothHFP {
        return [
          "connected": true,
          "routeType": "bluetooth",
          "deviceName": out.portName
        ]
      }
    }

    for out in outputs {
      let port = out.portType
      if port == .headphones || port == .usbAudio || port == .lineOut {
        return [
          "connected": true,
          "routeType": "wired",
          "deviceName": out.portName
        ]
      }
    }

    return [
      "connected": false,
      "routeType": "speaker",
      "deviceName": nil
    ]
  }

  private func emitRouteIfChanged() {
    let payload = inspectOutputRoute()
    let prevConnected = lastRoutePayload?["connected"] as? Bool
    let prevType = lastRoutePayload?["routeType"] as? String
    let prevName = lastRoutePayload?["deviceName"] as? String
    let nextConnected = payload["connected"] as? Bool
    let nextType = payload["routeType"] as? String
    let nextName = payload["deviceName"] as? String

    if prevConnected != nextConnected || prevType != nextType || prevName != nextName {
      lastRoutePayload = payload
      sendEvent("onAudioRouteChange", payload)
    }
  }

  private func registerObservers() {
    let nc = NotificationCenter.default
    lastRoutePayload = inspectOutputRoute()

    routeObserver = nc.addObserver(
      forName: AVAudioSession.routeChangeNotification,
      object: AVAudioSession.sharedInstance(),
      queue: nil
    ) { [weak self] _ in
      self?.emitRouteIfChanged()
    }

    configObserver = nc.addObserver(
      forName: .AVAudioEngineConfigurationChange,
      object: nil,
      queue: nil
    ) { [weak self] _ in
      guard let self = self else { return }
      self.audioQueue.async {
        if self.isMetering {
          try? self.restartEngineForMeteringLocked()
        }
      }
    }
  }

  private func unregisterObservers() {
    let nc = NotificationCenter.default
    if let obs = routeObserver {
      nc.removeObserver(obs)
      routeObserver = nil
    }
    if let obs = configObserver {
      nc.removeObserver(obs)
      configObserver = nil
    }
  }

  private func configureAudioSessionLocked(requireRecording: Bool) throws {
    let session = AVAudioSession.sharedInstance()
    if requireRecording {
      // Explicitly allow ONLY Bluetooth A2DP (never .allowBluetooth HFP) so Bluetooth earpods
      // remain in full-bandwidth stereo while recording exclusively from the iPhone's built-in mic.
      try session.setCategory(
        .playAndRecord,
        mode: .measurement,
        options: [.allowBluetoothA2DP, .mixWithOthers]
      )
      if let builtInMic = session.availableInputs?.first(where: { $0.portType == .builtInMic }) {
        try? session.setPreferredInput(builtInMic)
      }
    } else {
      try session.setCategory(
        .playback,
        mode: .default,
        options: [.allowBluetoothA2DP, .mixWithOthers]
      )
    }
    try session.setActive(true)
  }

  private func ensureEngineLocked() throws -> (AVAudioEngine, AVAudioPlayerNode) {
    if let existingEngine = engine, let existingPlayer = playerNode {
      if !existingEngine.isRunning {
        try existingEngine.start()
      }
      return (existingEngine, existingPlayer)
    }

    let newEngine = AVAudioEngine()
    let newPlayer = AVAudioPlayerNode()
    newEngine.attach(newPlayer)

    let stereoFormat = AVAudioFormat(standardFormatWithSampleRate: 44100.0, channels: 2)!
    newEngine.connect(newPlayer, to: newEngine.mainMixerNode, format: stereoFormat)
    newEngine.prepare()
    try newEngine.start()

    engine = newEngine
    playerNode = newPlayer
    return (newEngine, newPlayer)
  }

  private func installMicTapLocked(on eng: AVAudioEngine) {
    let inputNode = eng.inputNode
    inputNode.removeTap(onBus: 0)

    let inputFormat = inputNode.outputFormat(forBus: 0)
    guard inputFormat.channelCount > 0, inputFormat.sampleRate > 0 else {
      return
    }

    sumSq = 0.0
    sampleCount = 0
    let targetWindowSamples = max(1024, Int(inputFormat.sampleRate * 0.18))

    inputNode.installTap(onBus: 0, bufferSize: 4096, format: inputFormat) { [weak self] buffer, _ in
      guard let self = self else { return }
      guard let channelData = buffer.floatChannelData else { return }
      let frameLength = Int(buffer.frameLength)
      guard frameLength > 0 else { return }

      let samples = channelData[0]
      var localSumSq = 0.0
      for i in 0..<frameLength {
        let s = Double(samples[i])
        localSumSq += s * s
      }

      self.audioQueue.async {
        guard self.isMetering else { return }
        self.sumSq += localSumSq
        self.sampleCount += frameLength

        if self.sampleCount >= targetWindowSamples {
          let rms = sqrt(self.sumSq / Double(self.sampleCount))
          let dbfs: Double
          if rms <= 1e-8 {
            dbfs = -160.0
          } else {
            dbfs = max(-160.0, min(0.0, 20.0 * log10(rms)))
          }
          self.sumSq = 0.0
          self.sampleCount = 0
          self.sendEvent("onNoiseSample", [
            "dbfs": dbfs,
            "rms": rms,
            "inputType": "MicrophoneBuiltIn"
          ])
        }
      }
    }
  }

  private func startNoiseMeterLocked() throws {
    let permission = AVAudioSession.sharedInstance().recordPermission
    if permission != .granted {
      throw NSError(
        domain: "HearCareAudioGuard",
        code: 1,
        userInfo: [NSLocalizedDescriptionKey: "Microphone permission denied"]
      )
    }

    stopNoiseMeterLocked()
    try configureAudioSessionLocked(requireRecording: true)

    // Rebuild engine when upgrading from playback-only so inputNode sees the active recording format
    if let eng = engine, eng.inputNode.outputFormat(forBus: 0).channelCount == 0 {
      playerNode?.stop()
      eng.stop()
      engine = nil
      playerNode = nil
    }

    let (eng, _) = try ensureEngineLocked()
    isMetering = true
    installMicTapLocked(on: eng)
  }

  private func restartEngineForMeteringLocked() throws {
    guard isMetering else { return }
    try configureAudioSessionLocked(requireRecording: true)
    engine?.inputNode.removeTap(onBus: 0)
    engine?.stop()
    engine = nil
    playerNode = nil
    let (eng, _) = try ensureEngineLocked()
    installMicTapLocked(on: eng)
  }

  private func stopNoiseMeterLocked() {
    isMetering = false
    sumSq = 0.0
    sampleCount = 0
    engine?.inputNode.removeTap(onBus: 0)
    if !isPlayingTone {
      engine?.stop()
    }
  }

  private func playStereoToneLocked(options: StereoToneOptions) throws {
    stopToneLocked()
    toneGeneration += 1
    let myGen = toneGeneration

    let useRecordingSession = isMetering && AVAudioSession.sharedInstance().recordPermission == .granted
    try configureAudioSessionLocked(requireRecording: useRecordingSession)
    let (_, player) = try ensureEngineLocked()

    let sampleRate = 44100.0
    let pulses = max(1, options.pulses)
    let pulseMs = max(20, options.pulseMs)
    let gapMs = max(0, options.gapMs)
    let rampMs = max(1, options.rampMs)
    let freq = min(16000.0, max(50.0, options.frequency))
    let amp = min(0.707, max(0.0, options.amplitude))

    let pulseSamples = max(1, Int((sampleRate * Double(pulseMs) / 1000.0).rounded()))
    let gapSamples = max(0, Int((sampleRate * Double(gapMs) / 1000.0).rounded()))
    let rampSamples = min(
      pulseSamples / 2,
      max(1, Int((sampleRate * Double(rampMs) / 1000.0).rounded()))
    )
    let totalSamples = pulses * pulseSamples + max(0, pulses - 1) * gapSamples
    let cycleSamples = pulseSamples + gapSamples

    let format = AVAudioFormat(standardFormatWithSampleRate: sampleRate, channels: 2)!
    guard let buffer = AVAudioPCMBuffer(
      pcmFormat: format,
      frameCapacity: AVAudioFrameCount(totalSamples)
    ),
    let channels = buffer.floatChannelData else {
      throw NSError(
        domain: "HearCareAudioGuard",
        code: 2,
        userInfo: [NSLocalizedDescriptionKey: "Failed to allocate stereo PCM buffer"]
      )
    }

    buffer.frameLength = AVAudioFrameCount(totalSamples)
    let leftData = channels[0]
    let rightData = channels[1]
    let leftActive = options.ear == "left" || options.ear == "both"
    let rightActive = options.ear == "right" || options.ear == "both"

    for i in 0..<totalSamples {
      let posInCycle = i % cycleSamples
      var sampleVal: Float = 0.0
      if posInCycle < pulseSamples {
        var envelope = 1.0
        if posInCycle < rampSamples {
          envelope = 0.5 * (1.0 - cos((Double.pi * Double(posInCycle)) / Double(rampSamples)))
        } else if posInCycle >= pulseSamples - rampSamples {
          let tailIdx = pulseSamples - 1 - posInCycle
          envelope = 0.5 * (1.0 - cos((Double.pi * Double(tailIdx)) / Double(rampSamples)))
        }
        let phase = (2.0 * Double.pi * freq * Double(posInCycle)) / sampleRate
        sampleVal = Float(sin(phase) * envelope * amp)
      }
      leftData[i] = leftActive ? sampleVal : 0.0
      rightData[i] = rightActive ? sampleVal : 0.0
    }

    isPlayingTone = true
    player.scheduleBuffer(buffer, at: nil, options: .interrupts) { [weak self] in
      self?.audioQueue.async {
        if self?.toneGeneration == myGen {
          self?.isPlayingTone = false
        }
      }
    }
    player.play()
  }

  private func stopToneLocked() {
    toneGeneration += 1
    isPlayingTone = false
    playerNode?.stop()
  }
}
