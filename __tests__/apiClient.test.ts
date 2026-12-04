import { api, ApiError, isTimeoutError } from '@/api/client';

describe('api client timeout & retry behavior', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('detects AbortError and timeout messages via isTimeoutError', () => {
    const abortErr = new Error('Aborted');
    abortErr.name = 'AbortError';
    expect(isTimeoutError(abortErr)).toBe(true);
    expect(isTimeoutError(new Error('Network request timed out'))).toBe(true);
    expect(isTimeoutError(new TypeError('Network request failed'))).toBe(false);
  });

  it('retries api.get once on a transient network error and resolves on the retry', async () => {
    const fetchMock = jest
      .fn()
      .mockRejectedValueOnce(new TypeError('Network request failed'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ data: { ok: true } }),
        json: async () => ({ data: { ok: true } }),
      } as unknown as Response);

    global.fetch = fetchMock as unknown as typeof fetch;

    const res = await api.get<{ ok: boolean }>('/health');
    expect(res.ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('throws ApiError with code TIMEOUT when api.post aborts due to timeout', async () => {
    const abortErr = new Error('The operation was aborted.');
    abortErr.name = 'AbortError';

    const fetchMock = jest.fn().mockRejectedValue(abortErr);
    global.fetch = fetchMock as unknown as typeof fetch;

    await expect(api.post('/specialist-applications', { fullName: 'Test' })).rejects.toMatchObject({
      name: expect.any(String),
      status: 0,
      code: 'TIMEOUT',
    });

    try {
      await api.post('/specialist-applications', { fullName: 'Test' });
      fail('Expected ApiError');
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).code).toBe('TIMEOUT');
      expect((err as ApiError).status).toBe(0);
    }
  });
});
