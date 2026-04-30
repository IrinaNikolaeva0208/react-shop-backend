import { handler } from '../../src/handlers/get-products-list';

describe('getProductsList', () => {
  it('should return products list', async () => {
    const response = await handler();

    expect(response.statusCode).toBe(200);

    const body = JSON.parse(response.body);

    expect(Array.isArray(body)).toBe(true);
    expect(body.length).toBeGreaterThan(0);
  });
});