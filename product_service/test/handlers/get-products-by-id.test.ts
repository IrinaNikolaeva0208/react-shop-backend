import { handler } from '../../src/handlers/get-products-by-id';

describe('getProductsById', () => {
  it('should return product by id', async () => {
    const response = await handler({
      pathParameters: {
        productId: '1',
      },
    } as any);

    expect(response.statusCode).toBe(200);

    const body = JSON.parse(response.body);

    expect(body.id).toBe('1');
  });

  it('should return 404 if product not found', async () => {
    const response = await handler({
      pathParameters: {
        productId: 'wrong-id',
      },
    } as any);

    expect(response.statusCode).toBe(404);

    const body = JSON.parse(response.body);

    expect(body.message).toBe('Product not found');
  });
});