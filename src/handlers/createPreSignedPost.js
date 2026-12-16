import middy from '@middy/core';
import eventNormalizer from '@middy/http-event-normalizer';
import jsonBodyParser from '@middy/http-json-body-parser';
import { ulid } from 'ulid';

import { createPreSignedPost } from '../s3Utils';

const createPreSignedPostHandler = async (event) => {
  const {
    headers: { 'x-company-id': companyId },
    body: { fileName, sourceType },
  } = event;
  const id = ulid();
  const preSignedPost = await createPreSignedPost({ companyId, fileName, id, sourceType });
  const headers = convertPreSignedPostFieldsToArray(preSignedPost.fields);

  return {
    statusCode: 201,
    body: JSON.stringify({ id, url: preSignedPost.url, headers }),
  };
};

const convertPreSignedPostFieldsToArray = (preSignedPostFields) => {
  const fieldProperties = Object.keys(preSignedPostFields);
  const headers = [];
  fieldProperties.forEach((fieldProperty) => {
    headers.push({ name: fieldProperty, value: preSignedPostFields[fieldProperty] });
  });

  return headers;
};

const { before: parseJsonBody } = jsonBodyParser();

const parseUploadBody = (request) => {
  try {
    parseJsonBody(request);
  } catch (error) {
    if (error?.statusCode !== 415 && error?.statusCode !== 422) throw error;

    // Parser causes may contain the request body; return only the parser's safe message.
    return {
      statusCode: error.statusCode,
      headers: { 'Content-Type': 'text/plain' },
      body: error.message,
    };
  }
};

export const handler = middy(createPreSignedPostHandler)
  .use(eventNormalizer())
  .before(parseUploadBody);
