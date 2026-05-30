import { SQSEvent } from 'aws-lambda';
import { TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { v4 as uuidv4 } from 'uuid';
import { dynamoDb } from '../utils/dynamodb';
import { CsvProduct } from '../types/csv-product';

const snsClient = new SNSClient({});

const PRODUCTS_TABLE_NAME = process.env.PRODUCTS_TABLE_NAME!;
const STOCKS_TABLE_NAME = process.env.STOCKS_TABLE_NAME!;
const SNS_TOPIC_ARN = process.env.SNS_TOPIC_ARN!;

export const parseNumber = (value: string | number | undefined) => {
  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string' && value.trim() !== '') {
    return Number(value);
  }

  return NaN;
};

export const isValidProduct = (product: CsvProduct) => {
  const price = parseNumber(product.price);
  const count = parseNumber(product.count);

  return (
    typeof product.title === 'string' &&
    product.title.trim().length > 0 &&
    typeof product.description === 'string' &&
    Number.isFinite(price) &&
    price > 0 &&
    Number.isInteger(count) &&
    count >= 0
  );
};

export const handler = async (event: SQSEvent) => {
  console.log('Incoming SQS event:', JSON.stringify(event));

  const createdProducts = [];

  for (const record of event.Records) {
    try {
      const productFromQueue = JSON.parse(record.body) as CsvProduct;

      if (!isValidProduct(productFromQueue)) {
        console.warn('Invalid product skipped:', productFromQueue);
        continue;
      }

      const id = uuidv4();
      const price = parseNumber(productFromQueue.price);
      const count = parseNumber(productFromQueue.count);

      const product = {
        id,
        title: productFromQueue.title!.trim(),
        description: productFromQueue.description!,
        price,
      };

      const stock = {
        product_id: id,
        count,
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

      createdProducts.push({
        ...product,
        count,
      });

      console.log('Product created:', product);
    } catch (error) {
      console.error('Failed to process SQS record:', record, error);
    }
  }

  if (createdProducts.length > 0) {
    await snsClient.send(
      new PublishCommand({
        TopicArn: SNS_TOPIC_ARN,
        Subject: 'Products were created',
        Message: JSON.stringify(createdProducts, null, 2),
        MessageAttributes: {
          count: {
            DataType: 'Number',
            StringValue: String(createdProducts.length),
          },
        },
      }),
    );
  }

  return {
    statusCode: 200,
    body: JSON.stringify({
      createdProductsCount: createdProducts.length,
    }),
  };
};