import { getSignedDownloadUrl } from '../src/s3Utils';

describe('When getting pre-signed download link', () => {
  it('should return a URL signed for one hour', async () => {
    // ARRANGE
    const key = 'foo';
    const fileName = 'bar.jpg';

    // ACT
    const link = await getSignedDownloadUrl({ key, fileName });

    // ASSERT
    expect(link).toBeString();
    expect(link).toStartWith('https://');
    expect(new URL(link).searchParams.get('X-Amz-Expires')).toBe('3600');
  });
});
