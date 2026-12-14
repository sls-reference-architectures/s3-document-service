import { getSignedDownloadUrl } from '../src/s3Utils';

describe('When getting pre-signed download link', () => {
  it('should return an HTTPS URL signed for 3600 seconds by default', async () => {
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

  it('should sign the URL for the requested duration', async () => {
    const link = await getSignedDownloadUrl({ key: 'foo', fileName: 'bar.jpg', expiresIn: 60 });

    expect(new URL(link).searchParams.get('X-Amz-Expires')).toBe('60');
  });
});
