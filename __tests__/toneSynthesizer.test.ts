import {
  dbHlToAmplitude,
  generateStereoPulsedToneWav,
  MAX_SAFE_AMPLITUDE,
  playClinicalTone,
  stopActiveTone,
  uint8ArrayToBase64,
} from '@/screening/toneSynthesizer';
import { AUDIOGRAM_FREQUENCIES } from '@/screening/types';

function readAscii(bytes: Uint8Array, start: number, len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += String.fromCharCode(bytes[start + i]);
  }
  return out;
}

describe('toneSynthesizer', () => {
  it('writes a valid 44-byte RIFF/WAVE header and exact PCM byte size', () => {
    const sampleRate = 44100;
    const wav = generateStereoPulsedToneWav({
      frequency: 1000,
      dbHl: 40,
      ear: 'left',
      pulses: 2,
      pulseMs: 100,
      gapMs: 50,
      sampleRate,
    });

    expect(readAscii(wav, 0, 4)).toBe('RIFF');
    expect(readAscii(wav, 8, 4)).toBe('WAVE');
    expect(readAscii(wav, 12, 4)).toBe('fmt ');
    expect(readAscii(wav, 36, 4)).toBe('data');

    const expectedSamples = Math.round(sampleRate * 0.1) * 2 + Math.round(sampleRate * 0.05);
    expect(wav.length).toBe(44 + expectedSamples * 4);
  });

  it('enforces strict Left-only and Right-only channel isolation across all 8 frequencies', () => {
    for (const hz of AUDIOGRAM_FREQUENCIES) {
      const leftWav = generateStereoPulsedToneWav({
        frequency: hz,
        dbHl: 60,
        ear: 'left',
        pulses: 1,
        pulseMs: 40,
        gapMs: 0,
      });
      const leftView = new DataView(leftWav.buffer);
      let leftNonZero = 0;
      for (let off = 44; off < leftWav.length; off += 4) {
        const l = leftView.getInt16(off, true);
        const r = leftView.getInt16(off + 2, true);
        expect(r).toBe(0);
        if (l !== 0) leftNonZero++;
      }
      expect(leftNonZero).toBeGreaterThan(0);

      const rightWav = generateStereoPulsedToneWav({
        frequency: hz,
        dbHl: 60,
        ear: 'right',
        pulses: 1,
        pulseMs: 40,
        gapMs: 0,
      });
      const rightView = new DataView(rightWav.buffer);
      let rightNonZero = 0;
      for (let off = 44; off < rightWav.length; off += 4) {
        const l = rightView.getInt16(off, true);
        const r = rightView.getInt16(off + 2, true);
        expect(l).toBe(0);
        if (r !== 0) rightNonZero++;
      }
      expect(rightNonZero).toBeGreaterThan(0);
    }
  });

  it('applies Hann anti-click fade ramps at pulse start and enforces -3 dBFS safety ceiling', () => {
    const wav = generateStereoPulsedToneWav({
      frequency: 1000,
      dbHl: 85,
      ear: 'both',
      pulses: 1,
      pulseMs: 100,
      gapMs: 0,
      rampMs: 20,
    });
    const view = new DataView(wav.buffer);
    // First sample of pulse must start at 0 due to Hann fade-in
    expect(view.getInt16(44, true)).toBe(0);

    for (const hz of AUDIOGRAM_FREQUENCIES) {
      const amp = dbHlToAmplitude(85, hz, 'over_ear');
      expect(amp).toBeLessThanOrEqual(MAX_SAFE_AMPLITUDE);
      expect(amp).toBeGreaterThan(0);
    }

    const b64 = uint8ArrayToBase64(wav.slice(0, 12));
    expect(b64).toMatch(/^[A-Za-z0-9+/=]+$/);
  });

  it('waits for in-flight Audio.Sound.createAsync and immediately mutes & unloads when stopActiveTone is called', async () => {
    const unloadAsync = jest.fn().mockResolvedValue(undefined);
    const setStatusAsync = jest.fn().mockResolvedValue(undefined);

    jest.doMock('expo-av', () => ({
      Audio: {
        setAudioModeAsync: jest.fn().mockResolvedValue(undefined),
        Sound: {
          createAsync: jest.fn(
            () =>
              new Promise((resolve) =>
                setTimeout(
                  () =>
                    resolve({
                      sound: {
                        unloadAsync,
                        setStatusAsync,
                      },
                    }),
                  60,
                ),
              ),
          ),
        },
      },
    }));

    const pendingPlay = playClinicalTone({
      frequency: 1000,
      dbHl: 30,
      ear: 'left',
      profile: 'in_ear_wired',
    });

    await new Promise((r) => setTimeout(r, 15));
    await stopActiveTone();
    await pendingPlay;

    expect(setStatusAsync).toHaveBeenCalledWith({ shouldPlay: false, volume: 0 });
    expect(unloadAsync).toHaveBeenCalled();
    jest.dontMock('expo-av');
  });

  it('skips Audio.setAudioModeAsync when preserveRecording is true, and resets it when false', async () => {
    jest.resetModules();
    const setAudioModeAsync = jest.fn().mockResolvedValue(undefined);
    const unloadAsync = jest.fn().mockResolvedValue(undefined);
    const setStatusAsync = jest.fn().mockResolvedValue(undefined);

    jest.doMock('expo-av', () => ({
      Audio: {
        setAudioModeAsync,
        Sound: {
          createAsync: jest.fn().mockResolvedValue({
            sound: {
              unloadAsync,
              setStatusAsync,
            },
          }),
        },
      },
    }));

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const isolatedSynth = require('@/screening/toneSynthesizer') as typeof import('@/screening/toneSynthesizer');

    await isolatedSynth.playClinicalTone({
      frequency: 1000,
      dbHl: 25,
      ear: 'left',
      profile: 'in_ear_wired',
      preserveRecording: true,
    });
    expect(setAudioModeAsync).not.toHaveBeenCalled();

    await isolatedSynth.playClinicalTone({
      frequency: 1000,
      dbHl: 25,
      ear: 'left',
      profile: 'in_ear_wired',
    });
    expect(setAudioModeAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        allowsRecordingIOS: false,
      }),
    );

    await isolatedSynth.stopActiveTone();
    jest.dontMock('expo-av');
  });
});
