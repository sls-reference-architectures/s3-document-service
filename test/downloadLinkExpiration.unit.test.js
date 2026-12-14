import { parseDownloadLinkExpiration } from '../src/downloadLinkExpiration';

describe('parseDownloadLinkExpiration', () => {
  it('defaults to 3600 seconds when omitted', () => {
    expect(parseDownloadLinkExpiration()).toBe(3600);
  });

  it.each([
    { value: '60', seconds: 60 },
    { value: '1', seconds: 1 },
    { value: '3600', seconds: 3600 },
  ])('accepts $value seconds', ({ value, seconds }) => {
    expect(parseDownloadLinkExpiration(value)).toBe(seconds);
  });

  it.each(['', 'abc', '0', '-1', '1.5', '3601', '1e2', ' 60 ', '60,120', null])(
    'rejects %p with HTTP 400 and the allowed range',
    (value) => {
      expect(() => parseDownloadLinkExpiration(value)).toThrow(
        expect.objectContaining({ statusCode: 400, message: expect.stringContaining('1 to 3600') }),
      );
    },
  );
});
