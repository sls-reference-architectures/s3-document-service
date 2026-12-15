import { BadRequest } from 'http-errors';
import { decodePageToken, encodePageToken } from '../src/pageToken';

const companyId = 'company';
const id = 'document';
const encodeJson = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

describe('page tokens', () => {
  it('rejects an empty document ID for the matching company', () => {
    expect(() => decodePageToken({ token: encodeJson({ companyId, id: '' }), companyId })).toThrow(
      BadRequest,
    );
  });

  it('round trips a key as base64url JSON', () => {
    const key = { companyId, id: 'document/☃' };
    const token = encodePageToken(key);

    expect(token).toBe(encodeJson(key));
    expect(decodePageToken({ token, companyId })).toStrictEqual(key);
  });

  it.each([
    { name: 'non-string input', token: null },
    { name: 'empty input', token: '' },
    { name: 'invalid base64url characters', token: '$not-base64url' },
    { name: 'padded base64', token: `${encodeJson({ companyId, id })}=` },
    { name: 'invalid UTF-8', token: Buffer.from([0xff]).toString('base64url') },
    { name: 'invalid JSON', token: Buffer.from('{').toString('base64url') },
    { name: 'missing companyId', token: encodeJson({ id }) },
    { name: 'missing id', token: encodeJson({ companyId }) },
    { name: 'non-string companyId', token: encodeJson({ companyId: 1, id }) },
    { name: 'non-string id', token: encodeJson({ companyId, id: 1 }) },
    { name: 'different company', token: encodeJson({ companyId: 'other-company', id }) },
  ])('rejects $name', ({ token }) => {
    expect(() => decodePageToken({ token, companyId })).toThrow(BadRequest);
  });
});
