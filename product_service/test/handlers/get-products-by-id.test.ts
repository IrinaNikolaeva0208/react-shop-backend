process.env.PRODUCTS_TABLE_NAME = 'products';
process.env.STOCKS_TABLE_NAME = 'stocks';

const sendMock = jest.fn();

jest.mock('../../src/utils/dynamodb', () => ({
  dynamoDb: { send: (...args: unknown[]) => sendMock(...args) },
}));

import { APIGatewayProxyEvent } from 'aws-lambda';
import { handler } from '../../src/handlers/get-products-by-id';

const buildEvent = (productId?: string) =>
  ({ pathParameters: productId ? { productId } : null } as unknown as APIGatewayProxyEvent);

describe('getProductsById', () => {
  beforeEach(() => {
    sendMock.mockReset();
  });

  it('should return product joined with stock', async () => {
    sendMock
      .mockResolvedValueOnce({
        Item: { id: '1', title: 'A', description: 'desc', price: 10 },
      })
      .mockResolvedValueOnce({ Item: { product_id: '1', count: 7 } });

    const response = await handler(buildEvent('1'));

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body)).toEqual({
      id: '1',
      title: 'A',
      description: 'desc',
      price: 10,
      count: 7,
    });
  });

  it('should default count to 0 when stock missing', async () => {
    sendMock
      .mockResolvedValueOnce({
        Item: { id: '1', title: 'A', description: 'desc', price: 10 },
      })
      .mockResolvedValueOnce({});

    const response = await handler(buildEvent('1'));

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body).count).toBe(0);
  });

  it('should return 400 if productId is missing', async () => {
    const response = await handler(buildEvent());

    expect(response.statusCode).toBe(400);
    expect(JSON.parse(response.body)).toEqual({ message: 'Product id is required' });
    expect(sendMock).not.toHaveBeenCalled();
  });

  it('should return 404 if product not found', async () => {
    sendMock.mockResolvedValueOnce({});

    const response = await handler(buildEvent('wrong-id'));

    expect(response.statusCode).toBe(404);
    expect(JSON.parse(response.body)).toEqual({ message: 'Product not found' });
  });

  it('should return 500 on DynamoDB error', async () => {
    sendMock.mockRejectedValueOnce(new Error('boom'));

    const response = await handler(buildEvent('1'));

    expect(response.statusCode).toBe(500);
    expect(JSON.parse(response.body)).toEqual({ message: 'Internal server error' });
  });
});
