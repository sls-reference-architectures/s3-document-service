import retry from 'async-retry';
import { BadRequest } from 'http-errors';

import DocumentMetadataRepository from '../src/documentMetadataRepository';
import DatabaseTestHelpers from './databaseTestHelpers';
import { createTestId } from './testDataGenerators';

describe('When getting document metadata by company', () => {
  const testHelpers = new DatabaseTestHelpers();
  const documentMetadataRepository = new DocumentMetadataRepository();

  afterAll(async () => {
    await testHelpers.teardown();
  });

  it('should return only document data for the company', async () => {
    // ARRANGE
    const { id, companyId } = await testHelpers.injectDocumentMetadata();
    await testHelpers.injectDocumentMetadata();

    await retry(
      async () => {
        // ACT
        const { items } = await documentMetadataRepository.getByCompany({ companyId });

        // ASSERT
        expect(items).toHaveLength(1);
        expect(items[0].id).toEqual(id);
      },
      { retries: 3 },
    );
  });

  it('should return array of document metadata', async () => {
    // ARRANGE
    const { companyId } = await testHelpers.injectDocumentMetadata();
    await testHelpers.injectDocumentMetadata({ companyId });

    await retry(
      async () => {
        // ACT
        const page = await documentMetadataRepository.getByCompany({ companyId });

        // ASSERT
        expect(page.items).toHaveLength(2);
        expect(page).not.toHaveProperty('nextToken');
      },
      { retries: 3 },
    );
  });

  it('returns two ordered pages without skipping or repeating a document', async () => {
    const { companyId, id: firstId } = await testHelpers.injectDocumentMetadata();
    const { id: secondId } = await testHelpers.injectDocumentMetadata({ companyId });
    const { id: thirdId } = await testHelpers.injectDocumentMetadata({ companyId });
    const orderedIds = [firstId, secondId, thirdId].sort();
    const limit = 2;

    await retry(
      async () => {
        const firstPage = await documentMetadataRepository.getByCompany({ companyId, limit });
        expect(firstPage.items.map(({ id }) => id)).toEqual(orderedIds.slice(0, limit));
        expect(firstPage.nextToken).toEqual(expect.any(String));

        const secondPage = await documentMetadataRepository.getByCompany({
          companyId,
          limit,
          nextToken: firstPage.nextToken,
        });
        expect(secondPage.items.map(({ id }) => id)).toEqual(orderedIds.slice(limit));
        expect(secondPage).not.toHaveProperty('nextToken');
      },
      { retries: 3 },
    );
  });

  it('omits the continuation token when the last page exactly fills the limit', async () => {
    const { companyId } = await testHelpers.injectDocumentMetadata();
    await testHelpers.injectDocumentMetadata({ companyId });

    await retry(
      async () => {
        const page = await documentMetadataRepository.getByCompany({ companyId, limit: 2 });

        expect(page.items).toHaveLength(2);
        expect(page).not.toHaveProperty('nextToken');
      },
      { retries: 3 },
    );
  });

  it('rejects a continuation token from another company', async () => {
    const { companyId } = await testHelpers.injectDocumentMetadata();
    await testHelpers.injectDocumentMetadata({ companyId });

    const nextToken = await retry(
      async () => {
        const page = await documentMetadataRepository.getByCompany({ companyId, limit: 1 });
        expect(page.nextToken).toEqual(expect.any(String));
        return page.nextToken;
      },
      { retries: 3 },
    );

    await expect(
      documentMetadataRepository.getByCompany({ companyId: createTestId(), limit: 1, nextToken }),
    ).rejects.toThrow(BadRequest);
  });
});
