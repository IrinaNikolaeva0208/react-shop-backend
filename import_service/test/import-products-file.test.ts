import { APIGatewayProxyEvent } from 'aws-lambda';

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn().mockResolvedValue('https://signed-url.test/upload'),
}));

import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { handler } from '../src/handlers/import-products-file';

describe('importProductsFile', () => {
  beforeEach(() => {
    process.env.BUCKET_NAME = 'test-bucket';
    jest.clearAllMocks();
  });

  it('should return signed url', async () => {
    const event = {
      queryStringParameters: {
        name: 'products.csv',
      },
    } as unknown as APIGatewayProxyEvent;

    const response = await handler(event);

    expect(response.statusCode).toBe(200);
    expect(response.body).toBe('https://signed-url.test/upload');
    expect(getSignedUrl).toHaveBeenCalledTimes(1);
  });

  it('should return 400 if name is missing', async () => {
    const event = {
      queryStringParameters: {},
    } as unknown as APIGatewayProxyEvent;

    const response = await handler(event);

    expect(response.statusCode).toBe(400);
    expect(JSON.parse(response.body).message).toBe('File name is required');
  });
});