import middy from '@middy/core';
import httpErrorHandler from '@middy/http-error-handler';
import eventNormalizer from '@middy/http-event-normalizer';
import ioLogger from '@middy/input-output-logger';
import DocumentMetadataRepository from '../documentMetadataRepository';
import { parseDownloadLinkExpiration } from '../downloadLinkExpiration';
import { getSignedDownloadUrl } from '../s3Utils';

const repo = new DocumentMetadataRepository();

const getDocumentMetadataByIdHandler = async (event) => {
  const {
    headers: { 'x-company-id': companyId },
    pathParameters: { id },
    queryStringParameters,
  } = event;
  const expiresIn = parseDownloadLinkExpiration(queryStringParameters?.expiresIn);
  const documentMetadata = await repo.getById({ id, companyId });
  const link = await getSignedDownloadUrl({
    key: documentMetadata.objectKey,
    fileName: documentMetadata.fileName,
    expiresIn,
  });
  documentMetadata.link = link;

  return documentMetadata;
};

export const handler = middy(getDocumentMetadataByIdHandler)
  .use(eventNormalizer())
  .use(ioLogger())
  .use(httpErrorHandler());
