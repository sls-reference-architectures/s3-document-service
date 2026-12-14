import { DeleteCommand, GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { NotFound } from 'http-errors';

import getDynamoDbClient from './documentClient';
import { decodePageToken, encodePageToken } from './pageToken';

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

  async getByCompany({ companyId, limit, nextToken }) {
    const params = {
      TableName: TABLE_NAME,
      KeyConditionExpression: 'companyId = :companyId',
      ExpressionAttributeValues: {
        ':companyId': companyId,
      },
    };
    if (nextToken !== undefined) {
      params.ExclusiveStartKey = decodePageToken({ token: nextToken, companyId });
    }
    if (limit !== undefined) {
      params.Limit = limit + 1;
    }
    const { Items, LastEvaluatedKey } = await this.documentClient.send(new QueryCommand(params));

    // Resume at the last returned item so the lookahead item is not skipped.
    if (limit !== undefined && Items?.length > limit) {
      return { items: Items.slice(0, limit), nextToken: encodePageToken(Items[limit - 1]) };
    }
    return LastEvaluatedKey
      ? { items: Items, nextToken: encodePageToken(LastEvaluatedKey) }
      : { items: Items };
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
