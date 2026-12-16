import { handler } from '../src/handlers/createPreSignedPost';
import { createPreSignedPost } from '../src/s3Utils';

jest.mock('../src/s3Utils', () => ({ createPreSignedPost: jest.fn() }));

const uploadRequest = ({ contentType, body }) => ({
  version: '2.0',
  headers: { 'content-type': contentType, 'x-company-id': 'company' },
  body,
});

beforeEach(() => {
  createPreSignedPost.mockReset();
});

it.each([
  {
    contentType: 'application/json',
    body: '{"fileName":',
    statusCode: 422,
    message: 'Invalid or malformed JSON was provided',
  },
  {
    contentType: 'text/plain',
    body: '{"fileName":"example.pdf"}',
    statusCode: 415,
    message: 'Unsupported Media Type',
  },
])(
  'returns $statusCode and "$message" without signing',
  async ({ contentType, body, statusCode, message }) => {
    const response = await handler(uploadRequest({ contentType, body }));

    expect(response).toMatchObject({
      statusCode,
      headers: { 'Content-Type': 'text/plain' },
      body: message,
    });
    expect(createPreSignedPost).not.toHaveBeenCalled();
  },
);

it('signs a valid JSON upload and returns the existing 201 response', async () => {
  const payload = { fileName: 'example.pdf', sourceType: 'example' };
  const url = 'https://uploads.example.test';
  createPreSignedPost.mockResolvedValueOnce({
    url,
    fields: { 'X-Amz-Meta-CompanyId': 'company', 'X-Amz-Meta-FileName': payload.fileName },
  });

  const response = await handler(
    uploadRequest({
      contentType: 'application/json; charset=utf-8',
      body: JSON.stringify(payload),
    }),
  );

  expect(response.statusCode).toBe(201);
  const { id } = JSON.parse(response.body);
  expect(id).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
  expect(response).toStrictEqual({
    statusCode: 201,
    body: JSON.stringify({
      id,
      url,
      headers: [
        { name: 'X-Amz-Meta-CompanyId', value: 'company' },
        { name: 'X-Amz-Meta-FileName', value: payload.fileName },
      ],
    }),
  });
  expect(createPreSignedPost).toHaveBeenCalledTimes(1);
  expect(createPreSignedPost).toHaveBeenCalledWith({ companyId: 'company', ...payload, id });
});

it('propagates an unexpected signing failure to the invocation caller', async () => {
  const error = new Error('Unexpected signer failure');
  createPreSignedPost.mockRejectedValueOnce(error);

  await expect(
    handler(
      uploadRequest({
        contentType: 'application/json',
        body: JSON.stringify({ fileName: 'example.pdf', sourceType: 'example' }),
      }),
    ),
  ).rejects.toBe(error);
});
