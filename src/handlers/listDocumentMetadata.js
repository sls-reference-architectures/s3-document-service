import DocumentMetadataRepository from '../documentMetadataRepository';

const repo = new DocumentMetadataRepository();

export const handler = async (event) => {
  console.log(event);
  const {
    headers: { 'x-company-id': companyId },
  } = event;
  const { items, lastEvaluatedKey } = await repo.getByCompany({ companyId });

  return { items, nextToken: lastEvaluatedKey };
};
