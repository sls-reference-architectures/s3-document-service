import getDynamoDbClient from '../src/documentClient';
import { handler } from '../src/handlers/listDocumentMetadata';

jest.mock('../src/documentClient', () => ({
  __esModule: true,
  default: jest.fn(() => ({ send: jest.fn() })),
}));

const [{ value: client }] = getDynamoDbClient.mock.results;

it.each([true, false])('preserves list JSON with continuation key present: %s', async (hasKey) => {
  const companyId = 'company';
  const key = { companyId, id: 'document' };
  const items = [{ ...key, fileName: 'document.pdf' }];
  client.send.mockResolvedValueOnce({ Items: items, ...(hasKey && { LastEvaluatedKey: key }) });

  const response = await handler({ headers: { 'x-company-id': companyId } });

  expect(JSON.parse(JSON.stringify(response))).toStrictEqual({
    items,
    ...(hasKey && { nextToken: key }),
  });
  const { input } = client.send.mock.lastCall[0];
  expect(input.ExpressionAttributeValues).toEqual({ ':companyId': companyId });
  expect(input).not.toHaveProperty('Limit');
  expect(input).not.toHaveProperty('ExclusiveStartKey');
});
