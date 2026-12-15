import axios from 'axios';
import retry from 'async-retry';
import DatabaseTestHelpers from './databaseTestHelpers';
import { createTestId } from './testDataGenerators';

const listDocuments = ({ companyId, params }) =>
  axios.get('/document-metadata', {
    baseURL: process.env.API_URL,
    headers: { 'x-company-id': companyId },
    params,
    validateStatus: () => true,
  });

describe('When listing document metadata through API', () => {
  const testHelpers = new DatabaseTestHelpers();

  afterAll(async () => {
    await testHelpers.teardown();
  });

  it('returns only items when no query parameters are given and there is no continuation', async () => {
    const { id, companyId } = await testHelpers.injectDocumentMetadata();

    await retry(
      async () => {
        const response = await listDocuments({ companyId });

        expect(response.status).toBe(200);
        expect(response.data).toStrictEqual({ items: [expect.objectContaining({ id })] });
      },
      { retries: 3 },
    );
  });

  it('pages without duplicating items and rejects reuse of the token by another company', async () => {
    const { companyId, id: firstId } = await testHelpers.injectDocumentMetadata();
    const { id: secondId } = await testHelpers.injectDocumentMetadata({ companyId });
    const { id: thirdId } = await testHelpers.injectDocumentMetadata({ companyId });

    const nextToken = await retry(
      async () => {
        const first = await listDocuments({ companyId, params: { limit: '2' } });
        expect(first.status).toBe(200);
        expect(first.data.items).toHaveLength(2);
        expect(typeof first.data.nextToken).toBe('string');

        const last = await listDocuments({
          companyId,
          params: { limit: '2', nextToken: first.data.nextToken },
        });
        expect(last.status).toBe(200);
        expect(last.data.items).toHaveLength(1);
        expect(last.data).not.toHaveProperty('nextToken');
        const allIds = [...first.data.items, ...last.data.items].map(({ id }) => id);
        expect(allIds.sort()).toStrictEqual([firstId, secondId, thirdId].sort());
        return first.data.nextToken;
      },
      { retries: 3 },
    );

    const response = await listDocuments({ companyId: createTestId(), params: { nextToken } });
    expect(response.status).toBe(400);
  });

  it.each([{ limit: '0' }, { limit: '101' }, { limit: 'abc' }, { nextToken: 'garbage!' }])(
    'returns a 400 for invalid query parameters %p',
    async (params) => {
      const response = await listDocuments({ companyId: createTestId(), params });

      expect(response.status).toBe(400);
    },
  );
});
