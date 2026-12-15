import retry from 'async-retry';

import DocumentMetadataRepository from '../src/documentMetadataRepository';
import DatabaseTestHelpers from './databaseTestHelpers';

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
        const { items } = await documentMetadataRepository.getByCompany({ companyId });

        // ASSERT
        expect(items).toHaveLength(2);
      },
      { retries: 3 },
    );
  });

  it('should use the last returned key to continue a limited query', async () => {
    const { companyId, id: firstId } = await testHelpers.injectDocumentMetadata();
    const { id: secondId } = await testHelpers.injectDocumentMetadata({ companyId });
    const { id: thirdId } = await testHelpers.injectDocumentMetadata({ companyId });
    const expectedIds = [firstId, secondId, thirdId].sort();

    await retry(
      async () => {
        const firstPage = await documentMetadataRepository.getByCompany({ companyId, limit: 2 });
        expect(firstPage.items).toHaveLength(2);
        expect(firstPage.lastEvaluatedKey).toStrictEqual({ companyId, id: expectedIds[1] });

        const secondPage = await documentMetadataRepository.getByCompany({
          companyId,
          limit: 2,
          exclusiveStartKey: firstPage.lastEvaluatedKey,
        });
        expect(secondPage.items).toHaveLength(1);
        expect(secondPage).not.toHaveProperty('lastEvaluatedKey');
        expect([...firstPage.items, ...secondPage.items].map(({ id }) => id)).toEqual(expectedIds);
      },
      { retries: 3 },
    );
  });

  it('should omit the continuation key when the items exactly fill the page', async () => {
    const { companyId } = await testHelpers.injectDocumentMetadata();
    await testHelpers.injectDocumentMetadata({ companyId });

    await retry(
      async () => {
        const page = await documentMetadataRepository.getByCompany({ companyId, limit: 2 });
        expect(page.items).toHaveLength(2);
        expect(page).not.toHaveProperty('lastEvaluatedKey');
      },
      { retries: 3 },
    );
  });
});
