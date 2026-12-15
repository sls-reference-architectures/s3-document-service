import { BadRequest } from 'http-errors';

export const encodePageToken = ({ companyId, id }) =>
  Buffer.from(JSON.stringify({ companyId, id })).toString('base64url');

export const decodePageToken = ({ token, companyId }) => {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]+$/.test(token)) {
    throw new BadRequest('Invalid page token');
  }
  const bytes = Buffer.from(token, 'base64url');
  if (bytes.toString('base64url') !== token) {
    throw new BadRequest('Invalid page token');
  }

  let key;
  try {
    key = JSON.parse(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes));
  } catch {
    throw new BadRequest('Invalid page token');
  }
  if (
    typeof key?.companyId !== 'string' ||
    typeof key.id !== 'string' ||
    key.id.length === 0 ||
    key.companyId !== companyId
  ) {
    throw new BadRequest('Invalid page token');
  }

  return { companyId: key.companyId, id: key.id };
};
