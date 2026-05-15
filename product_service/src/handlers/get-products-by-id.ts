import { APIGatewayProxyEvent } from 'aws-lambda';
import { GetCommand } from '@aws-sdk/lib-dynamodb';
import { dynamoDb } from '../utils/dynamodb';
import { buildResponse } from '../utils/build-response';
import { Product } from '../types/product'
import { Stock } from '../types/stock';

const PRODUCTS_TABLE_NAME = process.env.PRODUCTS_TABLE_NAME!;
const STOCKS_TABLE_NAME = process.env.STOCKS_TABLE_NAME!;

export const handler = async (event: APIGatewayProxyEvent) => {
  console.log('Incoming request:', JSON.stringify(event));

  try {
    const productId = event.pathParameters?.productId;

    if (!productId) {
      return buildResponse(400, {
        message: 'Product id is required',
      });
    }

    const productResult = await dynamoDb.send(
      new GetCommand({
        TableName: PRODUCTS_TABLE_NAME,
        Key: {
          id: productId,
        },
      }),
    );

    if (!productResult.Item) {
      return buildResponse(404, {
        message: 'Product not found',
      });
    }

    const stockResult = await dynamoDb.send(
      new GetCommand({
        TableName: STOCKS_TABLE_NAME,
        Key: {
          product_id: productId,
        },
      }),
    );

    const product = productResult.Item as Product;
    const stock = stockResult.Item as Stock | undefined;

    return buildResponse(200, {
      ...product,
      count: stock?.count ?? 0,
    });
  } catch (error) {
    console.error('getProductsById error:', error);

    return buildResponse(500, {
      message: 'Internal server error',
    });
  }
};