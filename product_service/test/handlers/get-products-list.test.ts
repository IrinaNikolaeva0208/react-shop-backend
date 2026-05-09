process.env.PRODUCTS_TABLE_NAME = 'products';
process.env.STOCKS_TABLE_NAME = 'stocks';

const sendMock = jest.fn();

jest.mock('../../src/utils/dynamodb', () => ({
  dynamoDb: { send: (...args: unknown[]) => sendMock(...args) },
}));

import { handler } from '../../src/handlers/get-products-list';

describe('getProductsList', () => {
  beforeEach(() => {
    sendMock.mockReset();
  });

  it('should return joined products with stock counts', async () => {
    sendMock
      .mockResolvedValueOnce({
        Items: [
          { id: '1', title: 'A', description: 'desc', price: 10 },
          { id: '2', title: 'B', description: 'desc', price: 20 },
        ],
      })
      .mockResolvedValueOnce({
        Items: [
          { product_id: '1', count: 5 },
          { product_id: '2', count: 0 },
        ],
      });

    const response = await handler({});

    expect(response.statusCode).toBe(200);

    const body = JSON.parse(response.body);

    expect(body).toEqual([
      { id: '1', title: 'A', description: 'desc', price: 10, count: 5 },
      { id: '2', title: 'B', description: 'desc', price: 20, count: 0 },
    ]);
  });

  it('should default count to 0 when stock is missing', async () => {
    sendMock
      .mockResolvedValueOnce({
        Items: [{ id: '1', title: 'A', description: 'desc', price: 10 }],
      })
      .mockResolvedValueOnce({ Items: [] });

    const response = await handler({});
    const body = JSON.parse(response.body);

    expect(response.statusCode).toBe(200);
    expect(body).toEqual([
      { id: '1', title: 'A', description: 'desc', price: 10, count: 0 },
    ]);
  });

  it('should return 500 on DynamoDB error', async () => {
    sendMock.mockRejectedValueOnce(new Error('boom'));

    const response = await handler({});

    expect(response.statusCode).toBe(500);
    expect(JSON.parse(response.body)).toEqual({ message: 'Internal server error' });
  });
});
