# S3 Document Service

A model pre-signed upload/download document service with events and metadata.

## Installation/Deployment

```bash
npm ci
npx sls deploy # Needs AWS credentials configured
```

## Testing

Install dependencies with `npm ci`, then choose the suite you need:

- **Local unit tests:** Run the following commands from the repository root. No AWS credentials or deployed resources are required.

  ```bash
  npm ci
  npm test
  ```

  `npm t` is an alias for `npm test`.

- **AWS integration tests:** `npm run test:int` requires AWS credentials and an existing DynamoDB table. It tests DynamoDB access and S3 URL signing without calling the deployed API.
- **AWS end-to-end tests:** `npm run test:e2e` requires AWS credentials and a deployed stack. The test runner needs:
  - `cloudformation:DescribeStacks` on the stack to discover the API endpoint.
  - `execute-api:Invoke` on the deployed API routes to make IAM-signed requests.
  - `dynamodb:PutItem` and `dynamodb:DeleteItem` on the configured table to create and clean up test records.
  - `s3:DeleteObject` on test objects in the configured bucket to clean up uploads. The uploads themselves use pre-signed POSTs.

## Deployed environment

The `dev` stack is left deployed between CI runs rather than torn down after
each one, which is safe because the API requires IAM auth (below). A weekly
[teardown workflow](.github/workflows/teardown.yml) removes it so the next
push exercises a cold create, not just an update.

## Authorization

The HTTP API is protected with IAM authorization (`authorizer: type: aws_iam`),
so every request must be SigV4-signed by a caller holding `execute-api:Invoke`
on the endpoint. Note this protects the _API_; the pre-signed S3 links it hands
back are separately time-limited and are used unsigned.

## Architecture

![image](ArchDiagram.png)

### To upload a file

1.  User requests an upload link from API Gateway
2.  User receives pre-signed upload link (good for 10 minutes)
3.  User uploads file directly to S3
4.  S3 raises a "File Created" event
5.  Lambda handles the S3 event and writes metadata to DynamoDB

### To download a file

1.  User calls `GET /document-metadata/{id}` to request file information.
2.  User receives the file metadata with a pre-signed download link. The link is signed for up to one hour but can expire sooner if the signing credentials expire.
3.  User downloads the file directly from S3. For a fresh link, call the endpoint again instead of reusing an old link.

## Database

DynamoDB

### Access Patterns

1. Get Document by `id`
2. List Documents by Company (tenant) with `GET /document-metadata` and the `x-company-id` header.

   Optional query parameters:

   - `limit`: Maximum number of documents to return per page, from `1` to `100` (decimal digits only). Without it, the query uses DynamoDB's default page boundary.
   - `nextToken`: The opaque string returned by a previous page. Send it unchanged with the same `x-company-id` to continue. The response contains `items` and omits `nextToken` on the last page.

   Empty query values are treated as omitted. Invalid limits and malformed or wrong-company tokens return HTTP `400`.

### Keys

PartitionKey: `companyId`
SortKey: `id` (ulid)

## File Storage

S3

### Keys

`[companyId]/[documentId]`
