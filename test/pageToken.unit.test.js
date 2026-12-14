import { BadRequest } from 'http-errors';

import { decodePageToken, encodePageToken } from '../src/pageToken';

describe('Document list page tokens', () => {
  const companyId = 'company';
  const key = { companyId, id: 'document' };

  it('encodes only the key as base64url JSON and decodes it for the same company', () => {
    const token = encodePageToken({ ...key, fileName: 'example.pdf' });

    expect(token).toEqual(Buffer.from(JSON.stringify(key)).toString('base64url'));
    expect(decodePageToken({ token, companyId })).toEqual(key);
  });

  const invalidUtf8Json = Buffer.concat([
    Buffer.from('{"companyId":"company","id":"'),
    Buffer.from([255]),
    Buffer.from('"}'),
  ]);

  it.each([
    { reason: 'invalid base64url characters', token: `${encodePageToken(key)}!` },
    { reason: 'invalid JSON', token: Buffer.from('{').toString('base64url') },
    { reason: 'invalid UTF-8', token: invalidUtf8Json.toString('base64url') },
    { reason: 'an empty token', token: '' },
    { reason: 'a non-string token', token: 123 },
  ])('rejects $reason', ({ token }) => {
    expect(() => decodePageToken({ token, companyId })).toThrow(BadRequest);
  });

  it.each([
    { reason: 'a missing companyId', invalidKey: { id: key.id } },
    { reason: 'a missing id', invalidKey: { companyId } },
    { reason: 'a non-string companyId', invalidKey: { ...key, companyId: 123 } },
    { reason: 'a non-string id', invalidKey: { ...key, id: 123 } },
    { reason: 'a different company', invalidKey: { ...key, companyId: 'another-company' } },
  ])('rejects a key with $reason', ({ invalidKey }) => {
    const token = Buffer.from(JSON.stringify(invalidKey)).toString('base64url');

    expect(() => decodePageToken({ token, companyId })).toThrow(BadRequest);
  });
});
