import {
  classifyAudioRouteSnapshot,
  createRandomizedLrSequence,
} from '@/screening/hardwareAdapter';

describe('hardwareAdapter', () => {
  it('classifies wired, bluetooth, and speaker audio routes accurately', () => {
    expect(classifyAudioRouteSnapshot(null)).toEqual({
      isHeadphoneConnected: false,
      routeType: 'unknown',
      deviceName: null,
    });

    expect(
      classifyAudioRouteSnapshot({
        connected: false,
        routeType: 'speaker',
        deviceName: null,
      }),
    ).toEqual({
      isHeadphoneConnected: false,
      routeType: 'speaker',
      deviceName: null,
    });

    expect(
      classifyAudioRouteSnapshot({
        connected: true,
        routeType: 'wired',
        deviceName: 'Wired Headset',
      }),
    ).toEqual({
      isHeadphoneConnected: true,
      routeType: 'wired',
      deviceName: 'Wired Headset',
    });

    expect(
      classifyAudioRouteSnapshot({
        connected: true,
        routeType: 'bluetooth',
        deviceName: 'AirPods Pro',
      }),
    ).toEqual({
      isHeadphoneConnected: true,
      routeType: 'bluetooth',
      deviceName: 'AirPods Pro',
    });
  });

  it('generates randomized blind 2-tone Left/Right sequences containing both ears', () => {
    const seqLeftFirst = createRandomizedLrSequence(() => 0.1);
    expect(seqLeftFirst).toEqual(['left', 'right']);

    const seqRightFirst = createRandomizedLrSequence(() => 0.9);
    expect(seqRightFirst).toEqual(['right', 'left']);
  });
});
