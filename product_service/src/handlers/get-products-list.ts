import { products } from '../data/products';
import { buildResponse } from '../utils/build-response';

export const handler = async () => {
  return buildResponse(200, products);
};