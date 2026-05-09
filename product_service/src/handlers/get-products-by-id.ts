import { APIGatewayProxyEvent } from 'aws-lambda';
import { products } from '../data/products';
import { buildResponse } from '../utils/build-response';

export const handler = async (event: APIGatewayProxyEvent) => {
  const productId = event.pathParameters?.productId;

  const product = products.find((item) => item.id === productId);

  if (!product) {
    return buildResponse(404, {
      message: 'Product not found',
    });
  }

  return buildResponse(200, product);
};