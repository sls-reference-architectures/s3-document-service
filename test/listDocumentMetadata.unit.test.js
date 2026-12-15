import getDynamoDbClient from '../src/documentClient';
import { handler } from '../src/handlers/listDocumentMetadata';
import { decodePageToken, encodePageToken } from '../src/pageToken';

jest.mock('../src/documentClient', () => ({
  __esModule: true,
  default: jest.fn(() => ({ send: jest.fn() })),
}));

const [{ value: client }] = getDynamoDbClient.mock.results;

const companyId = 'company';
const headers = { 'x-company-id': companyId };
const key = { companyId, id: 'document' };
const items = [{ ...key, fileName: 'document.pdf' }];

beforeEach(() => {
  client.send.mockReset();
});

afterEach(() => {
  jest.restoreAllMocks();
});

it('omits every file name from response logs without changing the returned documents', async () => {
  const log = jest.spyOn(console, 'log').mockImplementation(() => {});
  const loggedItems = [
    { ...key, objectKey: `${companyId}/${key.id}` },
    { companyId, id: 'other-document', objectKey: `${companyId}/other-document` },
  ];
  const listedItems = [
    { ...loggedItems[0], fileName: 'document.pdf' },
    { ...loggedItems[1], fileName: 'other-document.pdf' },
  ];
  client.send.mockResolvedValueOnce({ Items: listedItems });

  await expect(handler({ headers })).resolves.toStrictEqual({ items: listedItems });

  const responseLogs = log.mock.calls
    .map(([message]) => JSON.parse(message).response)
    .filter(Boolean);
  expect(responseLogs).toStrictEqual([{ items: loggedItems }]);
});

it('encodes the default query continuation key without changing the items', async () => {
  client.send.mockResolvedValueOnce({ Items: items, LastEvaluatedKey: key });

  const response = await handler({ headers });

  expect(response).toStrictEqual({ items, nextToken: expect.any(String) });
  expect(decodePageToken({ token: response.nextToken, companyId })).toStrictEqual(key);
  const { input } = client.send.mock.lastCall[0];
  expect(input.ExpressionAttributeValues).toEqual({ ':companyId': companyId });
  expect(input).not.toHaveProperty('Limit');
  expect(input).not.toHaveProperty('ExclusiveStartKey');
});

it.each([undefined, { limit: '', nextToken: '' }])(
  'leaves the query unchanged and omits nextToken on the last page with query %p',
  async (queryStringParameters) => {
    client.send.mockResolvedValueOnce({ Items: items });

    await expect(handler({ headers, queryStringParameters })).resolves.toStrictEqual({ items });
    const { input } = client.send.mock.lastCall[0];
    expect(input).not.toHaveProperty('Limit');
    expect(input).not.toHaveProperty('ExclusiveStartKey');
  },
);

it('passes the numeric limit and decoded start key to the query', async () => {
  const startKey = { companyId, id: 'previous' };
  client.send.mockResolvedValueOnce({ Items: items });

  const response = await handler({
    headers,
    queryStringParameters: { limit: '002', nextToken: encodePageToken(startKey) },
  });

  expect(response).toStrictEqual({ items });
  expect(client.send.mock.lastCall[0].input).toMatchObject({
    Limit: 3,
    ExclusiveStartKey: startKey,
  });
});

it.each(['0', '101', 'abc', '1e2', '1.0', '+1', '2\n'])(
  'rejects invalid limit %p before querying DynamoDB',
  async (limit) => {
    const response = await handler({ headers, queryStringParameters: { limit } });

    expect(response.statusCode).toBe(400);
    expect(client.send).not.toHaveBeenCalled();
  },
);

it.each(['garbage!', encodePageToken({ ...key, companyId: 'other-company' })])(
  'rejects an invalid continuation before querying DynamoDB',
  async (nextToken) => {
    const response = await handler({ headers, queryStringParameters: { nextToken } });

    expect(response.statusCode).toBe(400);
    expect(client.send).not.toHaveBeenCalled();
  },
);
