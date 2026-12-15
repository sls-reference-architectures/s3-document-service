import getDynamoDbClient from '../src/documentClient';
import { handler as getDocumentMetadataById } from '../src/handlers/getDocumentMetadataById';
import { handler as listDocumentMetadata } from '../src/handlers/listDocumentMetadata';
import { handler as saveDocumentMetadata } from '../src/handlers/saveDocumentMetadata';
import { getHeadObject, getSignedDownloadUrl } from '../src/s3Utils';

jest.mock('../src/documentClient', () => {
  const client = { send: jest.fn() };
  return { __esModule: true, default: jest.fn(() => client) };
});
jest.mock('../src/s3Utils');

const [{ value: client }] = getDynamoDbClient.mock.results;
const companyId = 'company';
const id = 'document';
const fileName = 'document.pdf';
const objectKey = `${companyId}/${id}`;
const document = { companyId, id, fileName, objectKey };
const headers = { 'x-company-id': companyId };
const sourceType = ' InVoIcE ';

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

const responseLogs = () =>
  console.log.mock.calls.map(([message]) => JSON.parse(message).response).filter(Boolean);

it.each([
  { name: 'a source type', s3Metadata: { sourcetype: sourceType }, attributes: { sourceType } },
  { name: 'an empty source type', s3Metadata: { sourcetype: '' }, attributes: { sourceType: '' } },
  { name: 'no source type', s3Metadata: {}, attributes: {} },
])('saves S3 metadata with $name', async ({ s3Metadata, attributes }) => {
  getHeadObject.mockResolvedValueOnce({
    Metadata: { companyid: companyId, filename: fileName, fileid: id, ...s3Metadata },
  });
  client.send.mockResolvedValueOnce({});

  await saveDocumentMetadata({ detail: { object: { key: objectKey } } });

  expect(getHeadObject).toHaveBeenCalledWith(objectKey);
  expect(client.send.mock.lastCall[0].input.Item).toStrictEqual({ ...document, ...attributes });
});

it.each([
  { name: 'with a stored source type', attributes: { sourceType } },
  { name: 'without a stored source type', attributes: {} },
])('returns a document by ID $name', async ({ attributes }) => {
  const link = 'https://example.com/download';
  client.send.mockResolvedValueOnce({ Item: { ...document, ...attributes } });
  getSignedDownloadUrl.mockResolvedValueOnce(link);

  await expect(getDocumentMetadataById({ headers, pathParameters: { id } })).resolves.toStrictEqual(
    {
      ...document,
      ...attributes,
      link,
    },
  );
  expect(responseLogs()).toStrictEqual([{ ...document, link }]);
});

it('returns stored source types without logging them or adding them to legacy items', async () => {
  const withSourceType = { ...document, sourceType };
  const withEmptySourceType = {
    ...document,
    id: 'empty',
    objectKey: `${companyId}/empty`,
    sourceType: '',
  };
  const legacyDocument = { ...document, id: 'legacy', objectKey: `${companyId}/legacy` };
  const items = [withSourceType, withEmptySourceType, legacyDocument];
  client.send.mockResolvedValueOnce({ Items: items.map((item) => ({ ...item })) });

  await expect(listDocumentMetadata({ headers })).resolves.toStrictEqual({ items });
  expect(responseLogs()).toStrictEqual([
    {
      items: items.map(({ id: documentId, objectKey: key }) => ({
        companyId,
        id: documentId,
        objectKey: key,
      })),
    },
  ]);
});
