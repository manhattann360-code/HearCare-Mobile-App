import {
  AGC_KNEE_DBFS,
  classifyNoiseZone,
  computeNextSmoothedDb,
  createAmbientNoiseController,
  dbfsToEstimatedDbSpl,
  dbSplToBarCount,
  median3,
  NOISE_BAR_COUNT,
  normalizeNativeMeteringToDbfs,
  rmsToDbfs,
  type ExpoAvAudioLike,
  type NativeRecordingInput,
  type NativeRecordingLike,
  type WebAudioEnvironment,
} from '@/screening/ambientNoise';

const androidNaturalLogMetering = (amplitude: number): number => {
  if (amplitude <= 0) return -160;
  return Math.trunc(20 * Math.log(amplitude / 32767));
};

function createMockExpoAv(options: {
  granted?: boolean;
  canAskAgain?: boolean;
  inputs?: NativeRecordingInput[];
  meteringSequence?: Array<{ isRecording?: boolean; isDoneRecording?: boolean; metering?: number }>;
  uri?: string | null;
}) {
  const {
    granted = true,
    canAskAgain = true,
    inputs = [
      { name: 'Wired Headset Mic', type: 'MicrophoneWired', uid: 'wired-1' },
      { name: 'Bluetooth SCO Mic', type: 'BluetoothSCO', uid: 'bt-1' },
      { name: 'Built-in Bottom Mic', type: 'MicrophoneBuiltIn', uid: 'builtin-1' },
    ],
    meteringSequence = [],
    uri = 'file:///cache/Audio/recording-test.m4a',
  } = options;

  let seqIndex = 0;
  let prepareCount = 0;
  let startCount = 0;
  let stopCount = 0;
  let statusCallbackCount = 0;
  const setInputCalls: string[] = [];
  let activePreparedCount = 0;
  let overlapViolation = false;

  class MockRecording implements NativeRecordingLike {
    async prepareToRecordAsync() {
      if (activePreparedCount > 0) {
        overlapViolation = true;
        throw new Error('Only one Recording object can be prepared at a given time.');
      }
      activePreparedCount += 1;
      prepareCount += 1;
    }

    async startAsync() {
      startCount += 1;
    }

    async getAvailableInputs() {
      return inputs;
    }

    async setInput(uid: string) {
      setInputCalls.push(uid);
    }

    async getStatusAsync() {
      const idx = Math.min(seqIndex, Math.max(0, meteringSequence.length - 1));
      seqIndex += 1;
      return (
        meteringSequence[idx] ?? {
          isRecording: true,
          isDoneRecording: false,
          metering: -160,
        }
      );
    }

    async stopAndUnloadAsync() {
      stopCount += 1;
      activePreparedCount = Math.max(0, activePreparedCount - 1);
    }

    getURI() {
      return uri;
    }

    setOnRecordingStatusUpdate() {
      statusCallbackCount += 1;
    }
  }

  const audioModule: ExpoAvAudioLike = {
    getPermissionsAsync: async () => ({ granted, canAskAgain }),
    requestPermissionsAsync: async () => ({ granted, canAskAgain }),
    setAudioModeAsync: async () => undefined,
    Recording: MockRecording as unknown as ExpoAvAudioLike['Recording'],
    RecordingOptionsPresets: {
      HIGH_QUALITY: {
        isMeteringEnabled: true,
        android: { extension: '.m4a', outputFormat: 2, audioEncoder: 3, sampleRate: 44100, numberOfChannels: 2, bitRate: 128000 },
        ios: { extension: '.m4a', outputFormat: 'aac ', audioQuality: 127, sampleRate: 44100, numberOfChannels: 2, bitRate: 128000 },
        web: { mimeType: 'audio/webm', bitsPerSecond: 128000 },
      },
    },
  };

  return {
    audioModule,
    stats: () => ({
      prepareCount,
      startCount,
      stopCount,
      statusCallbackCount,
      setInputCalls,
      overlapViolation,
    }),
  };
}

describe('ambientNoise', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('converts consumer-mic dBFS and linear RMS into calibrated dB SPL estimates continuously across AGC knee', () => {
    expect(dbfsToEstimatedDbSpl(-160)).toBe(20);
    expect(dbfsToEstimatedDbSpl(-38)).toBe(34);
    expect(classifyNoiseZone(dbfsToEstimatedDbSpl(-38))).toBe('quiet');

    expect(dbfsToEstimatedDbSpl(AGC_KNEE_DBFS)).toBe(50);
    expect(classifyNoiseZone(dbfsToEstimatedDbSpl(AGC_KNEE_DBFS))).toBe('moderate');

    // Continuous across -22 dBFS knee (no jump between -23, -22, -21)
    expect(dbfsToEstimatedDbSpl(-23)).toBe(49);
    expect(dbfsToEstimatedDbSpl(-22)).toBe(50);
    expect(dbfsToEstimatedDbSpl(-21)).toBe(52);

    expect(dbfsToEstimatedDbSpl(-12)).toBe(66);
    expect(classifyNoiseZone(dbfsToEstimatedDbSpl(-12))).toBe('noisy');
    expect(dbfsToEstimatedDbSpl(0)).toBe(85);
    expect(dbfsToEstimatedDbSpl(Number.NaN)).toBe(32);

    expect(rmsToDbfs(0)).toBe(-160);
    expect(rmsToDbfs(1)).toBe(0);
    expect(rmsToDbfs(0.1)).toBeCloseTo(-20, 5);
  });

  it('normalizes Android expo-av natural-log metering accurately for real calm rooms vs loud music', () => {
    // Calm indoor room on smartphone AGC (amplitude 1200..2920 -> raw ln metering -76..-55)
    // Previously mapped to 62..70 dB ("Too Noisy"); now calibrated to 30..38 dB ("Quiet").
    for (const amp of [1200, 2000, 2920]) {
      const raw = androidNaturalLogMetering(amp);
      const dbfs = normalizeNativeMeteringToDbfs(raw, 'android');
      expect(dbfs).not.toBeNull();
      const spl = dbfsToEstimatedDbSpl(dbfs!);
      expect(spl).toBeGreaterThanOrEqual(30);
      expect(spl).toBeLessThan(40);
      expect(classifyNoiseZone(spl)).toBe('quiet');
    }

    // Moderate room noise (fan / distant chatter, amplitude ~5000 -> raw ln metering -43) -> 40..50 dB (Moderate)
    const modRaw = androidNaturalLogMetering(5000);
    const modSpl = dbfsToEstimatedDbSpl(normalizeNativeMeteringToDbfs(modRaw, 'android')!);
    expect(modSpl).toBeGreaterThanOrEqual(40);
    expect(modSpl).toBeLessThanOrEqual(50);
    expect(classifyNoiseZone(modSpl)).toBe('moderate');

    // Loud music in room (amplitude ~15000 -> raw ln metering -18) -> > 55 dB (Noisy)
    const musicRaw = androidNaturalLogMetering(15000);
    const musicSpl = dbfsToEstimatedDbSpl(normalizeNativeMeteringToDbfs(musicRaw, 'android')!);
    expect(musicSpl).toBeGreaterThan(55);
    expect(classifyNoiseZone(musicSpl)).toBe('noisy');

    // Exact Android zero-amplitude sentinel (-160) returns null; adjacent non-zero readings (-161, -159) are valid
    expect(normalizeNativeMeteringToDbfs(-160, 'android')).toBeNull();
    expect(normalizeNativeMeteringToDbfs(androidNaturalLogMetering(10), 'android')).not.toBeNull();
    expect(normalizeNativeMeteringToDbfs(androidNaturalLogMetering(11), 'android')).not.toBeNull();
  });

  it('normalizes iOS base-10 dBFS metering and sentinel values', () => {
    expect(dbfsToEstimatedDbSpl(normalizeNativeMeteringToDbfs(-38, 'ios')!)).toBe(34);
    expect(classifyNoiseZone(dbfsToEstimatedDbSpl(normalizeNativeMeteringToDbfs(-38, 'ios')!))).toBe('quiet');
    expect(dbfsToEstimatedDbSpl(normalizeNativeMeteringToDbfs(-26, 'ios')!)).toBe(46);
    expect(classifyNoiseZone(dbfsToEstimatedDbSpl(normalizeNativeMeteringToDbfs(-26, 'ios')!))).toBe('moderate');
    expect(dbfsToEstimatedDbSpl(normalizeNativeMeteringToDbfs(-14, 'ios')!)).toBe(63);
    expect(classifyNoiseZone(dbfsToEstimatedDbSpl(normalizeNativeMeteringToDbfs(-14, 'ios')!))).toBe('noisy');
    expect(normalizeNativeMeteringToDbfs(-160, 'ios')).toBeNull();
  });

  it('classifies noise zones, maps dB SPL to bar counts, and computes 3-sample median', () => {
    expect(classifyNoiseZone(25)).toBe('quiet');
    expect(classifyNoiseZone(39)).toBe('quiet');
    expect(classifyNoiseZone(40)).toBe('moderate');
    expect(classifyNoiseZone(50)).toBe('moderate');
    expect(classifyNoiseZone(51)).toBe('noisy');

    expect(dbSplToBarCount(20)).toBeGreaterThanOrEqual(1);
    expect(dbSplToBarCount(85)).toBe(NOISE_BAR_COUNT);
    expect(dbSplToBarCount(55)).toBeGreaterThan(dbSplToBarCount(32));

    expect(median3(34, 78, 35)).toBe(35);
    expect(median3(64, 62, 34)).toBe(62);
  });

  it('snaps to first live sample and tracks rising and falling noise symmetrically without quantization stall', () => {
    const ema = computeNextSmoothedDb(null, 58);
    expect(ema).toBe(58);

    // Small +1 dB steps should accumulate smoothly in floating point without stalling
    const afterOne = computeNextSmoothedDb(32, 33);
    expect(afterOne).toBeGreaterThan(32);
    const afterTwo = computeNextSmoothedDb(afterOne, 33);
    const afterThree = computeNextSmoothedDb(afterTwo, 33);
    expect(Math.round(afterThree)).toBe(33);

    // Monotonic rise when sustained loud music starts
    let rising = 32;
    for (let i = 0; i < 6; i++) {
      const next = computeNextSmoothedDb(rising, 64);
      expect(next).toBeGreaterThan(rising);
      rising = next;
    }
    expect(Math.round(rising)).toBeGreaterThan(55);

    // Monotonic fall when room returns to quiet
    let falling = rising;
    for (let i = 0; i < 8; i++) {
      const next = computeNextSmoothedDb(falling, 30);
      expect(next).toBeLessThan(falling);
      falling = next;
    }
    expect(Math.round(falling)).toBeLessThan(38);
  });

  it('rejects single-frame handling spikes while registering sustained loud music in real time', async () => {
    jest.useFakeTimers();
    const mockAv = createMockExpoAv({
      meteringSequence: [
        { isRecording: true, metering: androidNaturalLogMetering(1500) },
        { isRecording: true, metering: androidNaturalLogMetering(1500) },
        // Single-frame 180ms phone touch/rustle spike (amplitude 25000)
        { isRecording: true, metering: androidNaturalLogMetering(25000) },
        { isRecording: true, metering: androidNaturalLogMetering(1500) },
        { isRecording: true, metering: androidNaturalLogMetering(1500) },
        // Sustained loud music starts (amplitude 16000)
        { isRecording: true, metering: androidNaturalLogMetering(16000) },
        { isRecording: true, metering: androidNaturalLogMetering(16000) },
        { isRecording: true, metering: androidNaturalLogMetering(16000) },
        { isRecording: true, metering: androidNaturalLogMetering(16000) },
        { isRecording: true, metering: androidNaturalLogMetering(16000) },
      ],
    });

    const controller = createAmbientNoiseController({
      platform: 'android',
      pollIntervalMs: 180,
      getExpoAv: () => mockAv.audioModule,
      deleteFile: async () => undefined,
    });

    await controller.startContinuous();

    // Ticks 1-5: calm room + single handling spike -> median3 filters spike, stays Quiet
    for (let i = 0; i < 5; i++) {
      await jest.advanceTimersByTimeAsync(180);
      expect(controller.getState().zone).toBe('quiet');
    }

    // Ticks 6-10: sustained music -> climbs cleanly into Noisy
    await jest.advanceTimersByTimeAsync(180 * 5);
    expect(controller.getState().zone).toBe('noisy');
    expect(controller.getState().dbSpl).toBeGreaterThan(50);

    await controller.stopAndReleaseForPlayback();
    controller.dispose();
  });

  it('selects built-in mic, streams real-time Android music updates, and deletes temp recording on release', async () => {
    jest.useFakeTimers();
    const deletedUris: string[] = [];
    const mockAv = createMockExpoAv({
      meteringSequence: [
        { isRecording: true, metering: androidNaturalLogMetering(1500) },
        { isRecording: true, metering: androidNaturalLogMetering(18000) },
        { isRecording: true, metering: androidNaturalLogMetering(18000) },
        { isRecording: true, metering: androidNaturalLogMetering(18000) },
        { isRecording: true, metering: androidNaturalLogMetering(18000) },
        { isRecording: true, metering: androidNaturalLogMetering(1500) },
        { isRecording: true, metering: androidNaturalLogMetering(1500) },
        { isRecording: true, metering: androidNaturalLogMetering(1500) },
        { isRecording: true, metering: androidNaturalLogMetering(1500) },
        { isRecording: true, metering: androidNaturalLogMetering(1500) },
        { isRecording: true, metering: androidNaturalLogMetering(1500) },
        { isRecording: true, metering: androidNaturalLogMetering(1500) },
        { isRecording: true, metering: androidNaturalLogMetering(1500) },
      ],
    });

    const controller = createAmbientNoiseController({
      platform: 'android',
      pollIntervalMs: 180,
      getExpoAv: () => mockAv.audioModule,
      deleteFile: async (uri) => {
        deletedUris.push(uri);
      },
    });

    const started = await controller.startContinuous();
    expect(started).toBe(true);
    expect(mockAv.stats().statusCallbackCount).toBe(0);
    expect(mockAv.stats().setInputCalls).toEqual(['builtin-1']);

    // First sample: calm indoor room
    await jest.advanceTimersByTimeAsync(180);
    expect(controller.getState().hasLiveSample).toBe(true);
    expect(controller.getState().zone).toBe('quiet');

    // Sustained loud music starts -> updates to noisy
    await jest.advanceTimersByTimeAsync(180 * 4);
    expect(controller.getState().zone).toBe('noisy');
    expect(controller.getState().dbSpl).toBeGreaterThan(50);

    // Music stops -> settles back down to quiet
    await jest.advanceTimersByTimeAsync(180 * 8);
    expect(controller.getState().zone).toBe('quiet');

    await controller.stopAndReleaseForPlayback();
    expect(controller.getState().isSampling).toBe(false);
    expect(deletedUris).toEqual(['file:///cache/Audio/recording-test.m4a']);
    controller.dispose();
  });

  it('falls back to wired mic after 6 consecutive silent ticks if built-in mic produces no signal', async () => {
    jest.useFakeTimers();
    const mockAv = createMockExpoAv({
      meteringSequence: [
        { isRecording: true, metering: -160 },
        { isRecording: true, metering: -160 },
        { isRecording: true, metering: -160 },
        { isRecording: true, metering: -160 },
        { isRecording: true, metering: -160 },
        { isRecording: true, metering: -160 },
        { isRecording: true, metering: androidNaturalLogMetering(18000) },
      ],
    });

    const controller = createAmbientNoiseController({
      platform: 'android',
      pollIntervalMs: 180,
      getExpoAv: () => mockAv.audioModule,
      deleteFile: async () => undefined,
    });

    await controller.startContinuous();
    await jest.advanceTimersByTimeAsync(180 * 6);
    expect(mockAv.stats().setInputCalls).toEqual(['builtin-1', 'wired-1']);

    await jest.advanceTimersByTimeAsync(180);
    expect(controller.getState().zone).toBe('noisy');
    await controller.stopAndReleaseForPlayback();
    controller.dispose();
  });

  it('opens OS settings when user retries a permanently denied mic permission and serializes concurrent starts', async () => {
    const openSettings = jest.fn(async () => undefined);
    const deniedAv = createMockExpoAv({ granted: false, canAskAgain: false });

    const deniedCtrl = createAmbientNoiseController({
      platform: 'android',
      getExpoAv: () => deniedAv.audioModule,
      openSettings,
    });

    expect(await deniedCtrl.startContinuous({ fromUserAction: false })).toBe(false);
    expect(openSettings).not.toHaveBeenCalled();

    expect(await deniedCtrl.startContinuous({ fromUserAction: true })).toBe(false);
    expect(openSettings).toHaveBeenCalledTimes(1);
    expect(deniedCtrl.getState().permissionStatus).toBe('denied');
    deniedCtrl.dispose();

    // Serialization check: overlapping startContinuous() calls must never violate single-recorder invariant
    const mockAv = createMockExpoAv({
      meteringSequence: [{ isRecording: true, metering: androidNaturalLogMetering(1500) }],
    });
    const serCtrl = createAmbientNoiseController({
      platform: 'android',
      getExpoAv: () => mockAv.audioModule,
      deleteFile: async () => undefined,
    });

    await Promise.all([serCtrl.startContinuous(), serCtrl.startContinuous()]);
    expect(mockAv.stats().overlapViolation).toBe(false);
    await serCtrl.stopAndReleaseForPlayback();
    serCtrl.dispose();
  });

  it('disables browser noise/echo/AGC DSP and resumes suspended AudioContext on Web', async () => {
    jest.useFakeTimers();
    let capturedConstraints: MediaStreamConstraints | null = null;
    let resumeCalled = false;
    let currentRms = 0.20; // ~ -14 dBFS -> ~ 63 dB SPL (Noisy)

    const webEnv: WebAudioEnvironment = {
      getUserMedia: async (constraints) => {
        capturedConstraints = constraints;
        return {
          getTracks: () => [{ stop: () => undefined, readyState: 'live' }],
        };
      },
      createAudioContext: () => {
        const ctx = {
          state: 'suspended' as 'suspended' | 'running',
          resume: async () => {
            resumeCalled = true;
            ctx.state = 'running';
          },
          createMediaStreamSource: () => ({ connect: () => undefined }),
          createAnalyser: () => ({
            fftSize: 2048,
            getFloatTimeDomainData: (arr: Float32Array) => {
              arr.fill(currentRms);
            },
            getByteTimeDomainData: (arr: Uint8Array) => {
              arr.fill(128);
            },
          }),
          close: async () => undefined,
        };
        return ctx;
      },
    };

    const controller = createAmbientNoiseController({
      platform: 'web',
      pollIntervalMs: 180,
      getWebAudio: () => webEnv,
    });

    const started = await controller.startContinuous();
    expect(started).toBe(true);
    expect(resumeCalled).toBe(true);
    expect(capturedConstraints).toEqual({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    await jest.advanceTimersByTimeAsync(180);
    expect(controller.getState().hasLiveSample).toBe(true);
    expect(controller.getState().zone).toBe('noisy');
    expect(controller.getState().dbSpl).toBeGreaterThan(55);

    currentRms = 0.008; // ~ -42 dBFS -> ~ 30 dB SPL (Quiet calm room)
    await jest.advanceTimersByTimeAsync(180 * 12);
    expect(controller.getState().zone).toBe('quiet');

    await controller.stopAndReleaseForPlayback();
    controller.dispose();
  });

  it('streams true RMS dBFS from HearCareAudioGuard on Android and iOS without touching MediaRecorder', async () => {
    for (const platformOs of ['android', 'ios'] as const) {
      let emitSample: ((ev: { dbfs: number; rms: number; inputType: string }) => void) | null = null;
      let startCalls = 0;
      let stopCalls = 0;
      let removed = false;

      const mockAv = createMockExpoAv({ granted: true });

      const controller = createAmbientNoiseController({
        platform: platformOs,
        getExpoAv: () => mockAv.audioModule,
        getNativeAudioGuard: () => ({
          startNoiseMeterAsync: async () => {
            startCalls += 1;
          },
          stopNoiseMeterAsync: async () => {
            stopCalls += 1;
          },
          addNoiseSampleListener: (listener) => {
            emitSample = listener;
            return {
              remove: () => {
                removed = true;
                emitSample = null;
              },
            };
          },
        }),
      });

      const started = await controller.startContinuous();
      expect(started).toBe(true);
      expect(startCalls).toBe(1);
      // Should NOT prepare expo-av MediaRecorder when HearCareAudioGuard is active
      expect(mockAv.stats().prepareCount).toBe(0);
      expect(controller.getState().isSampling).toBe(true);

      // Calm room (-38 dBFS -> 34 dB Quiet)
      emitSample!({ dbfs: -38, rms: 0.0126, inputType: 'MicrophoneBuiltIn' });
      expect(controller.getState().hasLiveSample).toBe(true);
      expect(controller.getState().zone).toBe('quiet');

      // Single-frame handling spike (-5 dBFS) rejected by 3-sample median filter
      emitSample!({ dbfs: -5, rms: 0.56, inputType: 'MicrophoneBuiltIn' });
      emitSample!({ dbfs: -37, rms: 0.014, inputType: 'MicrophoneBuiltIn' });
      expect(controller.getState().zone).toBe('quiet');

      // Sustained loud music (-12 dBFS -> 66 dB Noisy)
      for (let i = 0; i < 6; i++) {
        emitSample!({ dbfs: -12, rms: 0.25, inputType: 'MicrophoneBuiltIn' });
      }
      expect(controller.getState().zone).toBe('noisy');
      expect(controller.getState().dbSpl).toBeGreaterThan(50);

      await controller.stopAndReleaseForPlayback();
      expect(stopCalls).toBe(1);
      expect(removed).toBe(true);
      expect(controller.getState().isSampling).toBe(false);
      controller.dispose();
    }
  });
});
