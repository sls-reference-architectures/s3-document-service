import { QueryCommand } from '@aws-sdk/lib-dynamodb';

import getDynamoDbClient from '../src/documentClient';
import DocumentMetadataRepository from '../src/documentMetadataRepository';
import { encodePageToken } from '../src/pageToken';

jest.mock('../src/documentClient', () => ({ __esModule: true, default: jest.fn() }));

describe('Querying document metadata pages', () => {
  const companyId = 'company';
  const items = ['a', 'b', 'c'].map((id) => ({ companyId, id }));
  const send = jest.fn();
  let repo;

  beforeEach(() => {
    send.mockReset();
    getDynamoDbClient.mockReturnValue({ send });
    repo = new DocumentMetadataRepository();
  });

  it('uses the last returned key instead of the lookahead key to resume the query', async () => {
    send
      .mockResolvedValueOnce({ Items: items, LastEvaluatedKey: items[2] })
      .mockResolvedValueOnce({ Items: [items[2]] });

    const firstPage = await repo.getByCompany({ companyId, limit: 2 });
    expect(firstPage).toEqual({ items: items.slice(0, 2), nextToken: encodePageToken(items[1]) });
    const [firstQuery] = send.mock.calls[0];
    expect(firstQuery).toBeInstanceOf(QueryCommand);
    expect(firstQuery.input).toMatchObject({
      ExpressionAttributeValues: { ':companyId': companyId },
      Limit: 3,
    });
    expect(firstQuery.input).not.toHaveProperty('ExclusiveStartKey');

    const secondPage = await repo.getByCompany({
      companyId,
      limit: 2,
      nextToken: firstPage.nextToken,
    });
    expect(send.mock.calls[1][0].input.ExclusiveStartKey).toEqual(items[1]);
    expect(secondPage).toStrictEqual({ items: [items[2]] });
  });

  it('does not make a next token when exactly the requested number of items remain', async () => {
    const lastItems = items.slice(0, 2);
    send.mockResolvedValueOnce({ Items: lastItems });

    expect(await repo.getByCompany({ companyId, limit: 2 })).toStrictEqual({ items: lastItems });
  });

  it.each([undefined, 2])(
    'encodes the DynamoDB key when there is no lookahead (limit %s)',
    async (limit) => {
      send.mockResolvedValueOnce({ Items: [items[0]], LastEvaluatedKey: items[0] });

      expect(await repo.getByCompany({ companyId, limit })).toEqual({
        items: [items[0]],
        nextToken: encodePageToken(items[0]),
      });
      if (limit === undefined) {
        expect(send.mock.calls[0][0].input).not.toHaveProperty('Limit');
      }
    },
  );
});
