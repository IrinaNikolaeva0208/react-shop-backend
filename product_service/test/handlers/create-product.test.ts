process.env.PRODUCTS_TABLE_NAME = 'products';
process.env.STOCKS_TABLE_NAME = 'stocks';

const sendMock = jest.fn();

jest.mock('../../src/utils/dynamodb', () => ({
  dynamoDb: { send: (...args: unknown[]) => sendMock(...args) },
}));

jest.mock('uuid', () => ({ v4: () => 'generated-id' }));

import { APIGatewayProxyEvent } from 'aws-lambda';
import { handler } from '../../src/handlers/create-product';

const buildEvent = (body: unknown, raw = false) =>
  ({
    body: body === null ? null : raw ? (body as string) : JSON.stringify(body),
  } as unknown as APIGatewayProxyEvent);

describe('createProduct', () => {
  beforeEach(() => {
    sendMock.mockReset();
  });

  it('should create a product and return 201', async () => {
    sendMock.mockResolvedValueOnce({});

    const response = await handler(
      buildEvent({ title: 'A', description: 'desc', price: 10, count: 3 }),
    );

    expect(response.statusCode).toBe(201);
    expect(JSON.parse(response.body)).toEqual({
      id: 'generated-id',
      title: 'A',
      description: 'desc',
      price: 10,
      count: 3,
    });
    expect(sendMock).toHaveBeenCalledTimes(1);
  });

  it('should return 400 if body is missing', async () => {
    const response = await handler(buildEvent(null));

    expect(response.statusCode).toBe(400);
    expect(JSON.parse(response.body)).toEqual({ message: 'Product data is required' });
  });

  it('should return 400 on invalid JSON', async () => {
    const response = await handler(buildEvent('not-json', true));

    expect(response.statusCode).toBe(400);
    expect(JSON.parse(response.body)).toEqual({ message: 'Invalid JSON body' });
  });

  it.each([
    { title: '', description: 'd', price: 10, count: 1 },
    { title: 'A', description: 'd', price: 0, count: 1 },
    { title: 'A', description: 'd', price: 10, count: -1 },
    { title: 'A', description: 'd', price: 10, count: 1.5 },
    { title: 'A', description: 'd', price: 10 },
    { description: 'd', price: 10, count: 1 },
  ])('should return 400 for invalid product data: %p', async (payload) => {
    const response = await handler(buildEvent(payload));

    expect(response.statusCode).toBe(400);
    expect(JSON.parse(response.body)).toEqual({ message: 'Invalid product data' });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('should return 500 on DynamoDB error', async () => {
    sendMock.mockRejectedValueOnce(new Error('boom'));

    const response = await handler(
      buildEvent({ title: 'A', description: 'desc', price: 10, count: 3 }),
    );

    expect(response.statusCode).toBe(500);
    expect(JSON.parse(response.body)).toEqual({ message: 'Internal server error' });
  });
});
