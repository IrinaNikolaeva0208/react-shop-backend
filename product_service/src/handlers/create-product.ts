import { APIGatewayProxyEvent } from 'aws-lambda';
import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { v4 as uuidv4 } from 'uuid';
import { dynamoDb } from '../utils/dynamodb';
import { buildResponse } from '../utils/build-response';

const PRODUCTS_TABLE_NAME = process.env.PRODUCTS_TABLE_NAME!;
const STOCKS_TABLE_NAME = process.env.STOCKS_TABLE_NAME!;

type CreateProductBody = {
  title?: string;
  description?: string;
  price?: number;
  count?: number;
};

const isValidProduct = (body: CreateProductBody) => {
  return (
    typeof body.title === 'string' &&
    body.title.trim().length > 0 &&
    typeof body.description === 'string' &&
    typeof body.price === 'number' &&
    body.price > 0 &&
    Number.isInteger(body.count) &&
    Number(body.count) >= 0
  );
};

export const handler = async (event: APIGatewayProxyEvent) => {
  console.log('Incoming request:', JSON.stringify(event));

  try {
    if (!event.body) {
      return buildResponse(400, {
        message: 'Product data is required',
      });
    }

    let body: CreateProductBody;

    try {
      body = JSON.parse(event.body);
    } catch {
      return buildResponse(400, {
        message: 'Invalid JSON body',
      });
    }

    if (!isValidProduct(body)) {
      return buildResponse(400, {
        message: 'Invalid product data',
      });
    }

    const id = uuidv4();

    const product = {
      id,
      title: body.title!.trim(),
      description: body.description!,
      price: body.price!,
    };

    const stock = {
      product_id: id,
      count: body.count!,
    };

    await dynamoDb.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: PRODUCTS_TABLE_NAME,
              Item: product,
            },
          },
          {
            Put: {
              TableName: STOCKS_TABLE_NAME,
              Item: stock,
            },
          },
        ],
      }),
    );

    return buildResponse(201, {
      ...product,
      count: stock.count,
    });
  } catch (error) {
    console.error('createProduct error:', error);

    return buildResponse(500, {
      message: 'Internal server error',
    });
  }
};