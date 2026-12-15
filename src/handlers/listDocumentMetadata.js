import middy from '@middy/core';
import httpErrorHandler from '@middy/http-error-handler';
import eventNormalizer from '@middy/http-event-normalizer';
import ioLogger from '@middy/input-output-logger';
import { BadRequest } from 'http-errors';
import DocumentMetadataRepository from '../documentMetadataRepository';
import { decodePageToken, encodePageToken } from '../pageToken';

const repo = new DocumentMetadataRepository();

const parseLimit = (value) => {
  if (value === undefined || value === '') return undefined;

  const limit = typeof value === 'string' && !/[^0-9]/.test(value) ? Number(value) : NaN;
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new BadRequest('limit must be a whole number from 1 to 100 using decimal digits only');
  }
  return limit;
};

const listDocumentMetadataHandler = async (event) => {
  const {
    headers: { 'x-company-id': companyId },
    queryStringParameters: { limit: rawLimit, nextToken = '' },
  } = event;
  const limit = parseLimit(rawLimit);
  const exclusiveStartKey =
    nextToken === '' ? undefined : decodePageToken({ token: nextToken, companyId });
  const { items, lastEvaluatedKey } = await repo.getByCompany({
    companyId,
    limit,
    exclusiveStartKey,
  });

  return { items, ...(lastEvaluatedKey && { nextToken: encodePageToken(lastEvaluatedKey) }) };
};

export const handler = middy(listDocumentMetadataHandler)
  .use(eventNormalizer())
  .use(
    ioLogger({
      omitPaths: [
        'event.headers',
        'event.cookies',
        'response.items.[].fileName',
        'response.items.[].sourceType',
      ],
    }),
  )
  .use(httpErrorHandler());
