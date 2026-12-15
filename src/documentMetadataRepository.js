import { DeleteCommand, GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { NotFound } from 'http-errors';

import getDynamoDbClient from './documentClient';

const {
  env: { TABLE_NAME },
} = process;

class DocumentMetadataRepository {
  constructor() {
    this.documentClient = getDynamoDbClient();
  }

  async create(documentMetadata) {
    const params = {
      TableName: TABLE_NAME,
      Item: documentMetadata,
    };

    await this.documentClient.send(new PutCommand(params));

    return documentMetadata;
  }

  async delete({ companyId, id }) {
    const params = {
      TableName: TABLE_NAME,
      Key: { companyId, id },
    };

    await this.documentClient.send(new DeleteCommand(params));
  }

  async getByCompany({ companyId, limit, exclusiveStartKey }) {
    if (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 1)) {
      throw new RangeError('Page size must be a positive integer');
    }

    const params = {
      TableName: TABLE_NAME,
      KeyConditionExpression: 'companyId = :companyId',
      ExpressionAttributeValues: {
        ':companyId': companyId,
      },
      ...(limit !== undefined && { Limit: limit + 1 }),
      ...(exclusiveStartKey !== undefined && { ExclusiveStartKey: exclusiveStartKey }),
    };
    const { Items, LastEvaluatedKey } = await this.documentClient.send(new QueryCommand(params));

    // The lookahead item belongs to the next page, so resume after the last returned item.
    if (limit !== undefined && Items.length > limit) {
      const items = Items.slice(0, limit);
      const last = items.at(-1);
      return { items, lastEvaluatedKey: { companyId: last.companyId, id: last.id } };
    }

    return { items: Items, ...(LastEvaluatedKey && { lastEvaluatedKey: LastEvaluatedKey }) };
  }

  async getById({ companyId, id }) {
    const params = {
      TableName: TABLE_NAME,
      Key: { companyId, id },
    };
    const { Item } = await this.documentClient.send(new GetCommand(params));
    if (!Item) {
      throw new NotFound(`Not Found: DocumentMetadata with companyId: ${companyId} and id: ${id}`);
    }

    return Item;
  }
}

export default DocumentMetadataRepository;
