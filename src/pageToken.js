import { BadRequest } from 'http-errors';

export const encodePageToken = ({ companyId, id }) =>
  Buffer.from(JSON.stringify({ companyId, id })).toString('base64url');

export const decodePageToken = ({ token, companyId }) => {
  let key;
  try {
    if (typeof token === 'string') {
      const bytes = Buffer.from(token, 'base64url');
      // Buffer also accepts non-base64url characters; require the canonical encoding.
      if (bytes.toString('base64url') === token) {
        key = JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes));
      }
    }
  } catch {
    throw new BadRequest('Invalid page token');
  }

  if (
    typeof key?.companyId !== 'string' ||
    typeof key.id !== 'string' ||
    key.companyId !== companyId
  ) {
    throw new BadRequest('Invalid page token');
  }
  return { companyId: key.companyId, id: key.id };
};
