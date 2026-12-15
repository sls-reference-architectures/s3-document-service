import getDynamoDbClient from '../src/documentClient';
import DocumentMetadataRepository from '../src/documentMetadataRepository';

jest.mock('../src/documentClient');

const companyId = 'company';
const items = ['001', '002', '003'].map((id) => ({ companyId, id, fileName: 'document.pdf' }));

it.each([0, -1, 1.5, '2', Number.POSITIVE_INFINITY])(
  'rejects an invalid page size (%p) without querying DynamoDB',
  async (limit) => {
    const send = jest.fn().mockResolvedValue({ Items: items.slice(0, 1) });
    getDynamoDbClient.mockReturnValue({ send });
    const repo = new DocumentMetadataRepository();

    await expect(repo.getByCompany({ companyId, limit })).rejects.toThrow(RangeError);
    expect(send).not.toHaveBeenCalled();
  },
);

it('queries for a lookahead item and returns the last visible key instead of the DynamoDB key', async () => {
  const exclusiveStartKey = { companyId, id: '000' };
  const send = jest
    .fn()
    .mockResolvedValue({ Items: items, LastEvaluatedKey: { companyId, id: '003' } });
  getDynamoDbClient.mockReturnValue({ send });
  const repo = new DocumentMetadataRepository();

  const page = await repo.getByCompany({ companyId, limit: 2, exclusiveStartKey });

  expect(send.mock.lastCall[0].input).toMatchObject({
    Limit: 3,
    ExclusiveStartKey: exclusiveStartKey,
  });
  expect(page).toStrictEqual({
    items: items.slice(0, 2),
    lastEvaluatedKey: { companyId, id: '002' },
  });
});

it('preserves the DynamoDB key when the query reaches its own boundary before the lookahead', async () => {
  const lastEvaluatedKey = { companyId, id: '001' };
  const send = jest
    .fn()
    .mockResolvedValue({ Items: items.slice(0, 1), LastEvaluatedKey: lastEvaluatedKey });
  getDynamoDbClient.mockReturnValue({ send });
  const repo = new DocumentMetadataRepository();

  const page = await repo.getByCompany({ companyId, limit: 2 });

  expect(page).toStrictEqual({ items: items.slice(0, 1), lastEvaluatedKey });
});
