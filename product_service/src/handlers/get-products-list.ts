import { ScanCommand } from '@aws-sdk/lib-dynamodb';
import { dynamoDb } from '../utils/dynamodb';
import { buildResponse } from '../utils/build-response';
import { Product } from '../types/product'
import { Stock } from '../types/stock';

const PRODUCTS_TABLE_NAME = process.env.PRODUCTS_TABLE_NAME!;
const STOCKS_TABLE_NAME = process.env.STOCKS_TABLE_NAME!;

export const handler = async (event: unknown) => {
  console.log('Incoming request:', JSON.stringify(event));

  try {
    const productsResult = await dynamoDb.send(
      new ScanCommand({
        TableName: PRODUCTS_TABLE_NAME,
      }),
    );

    const stocksResult = await dynamoDb.send(
      new ScanCommand({
        TableName: STOCKS_TABLE_NAME,
      }),
    );

    const products = (productsResult.Items ?? []) as Product[];
    const stocks = (stocksResult.Items ?? []) as Stock[];

    const joinedProducts = products.map((product) => {
      const stock = stocks.find((item) => item.product_id === product.id);

      return {
        ...product,
        count: stock?.count ?? 0,
      };
    });

    return buildResponse(200, joinedProducts);
  } catch (error) {
    console.error('getProductsList error:', error);

    return buildResponse(500, {
      message: 'Internal server error',
    });
  }
};