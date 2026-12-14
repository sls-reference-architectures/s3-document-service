import { BadRequest } from 'http-errors';

export const MaxDownloadLinkExpirationSeconds = 3600;

export const parseDownloadLinkExpiration = (value) => {
  if (value === undefined) {
    return MaxDownloadLinkExpirationSeconds;
  }

  const seconds = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
  if (seconds >= 1 && seconds <= MaxDownloadLinkExpirationSeconds) {
    return seconds;
  }

  throw new BadRequest(
    `expiresIn must be a whole number from 1 to ${MaxDownloadLinkExpirationSeconds} seconds`,
  );
};
