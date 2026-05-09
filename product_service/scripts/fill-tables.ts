import { PutCommand } from '@aws-sdk/lib-dynamodb';
import { dynamoDb } from '../src/utils/dynamodb';

const PRODUCTS_TABLE_NAME = 'products';
const STOCKS_TABLE_NAME = 'stocks';

const products = [
  {
    id: 'bd237e16-916b-427d-b446-931ae1555d9e',
    title: 'Apple iPhone 99',
    description: 'Smartphone with 128TB storage',
    price: 799,
    count: 5,
  },
  {
    id: 'bd230e16-916b-427d-b446-931ae1555d9e',
    title: 'Samsung Galaxy S100',
    description: 'Android smartphone with AMOLED display',
    price: 899,
    count: 7,
  },
  {
    id: '8d237e16-916b-427d-b446-931ae1555d9e',
    title: 'Google Pixel X',
    description: 'Smartphone with Google Tensor processor',
    price: 699,
    count: 4,
  },
  {
    id: 'bd237e16-916b-427d-b446-931ae1555d92',
    title: 'MacBook Air M200',
    description: 'Lightweight laptop with Apple M2 chip',
    price: 1199,
    count: 3,
  },
];

async function fillTables() {
  for (const product of products) {
    const { count, ...productItem } = product;

    await dynamoDb.send(
      new PutCommand({
        TableName: PRODUCTS_TABLE_NAME,
        Item: productItem,
      }),
    );

    await dynamoDb.send(
      new PutCommand({
        TableName: STOCKS_TABLE_NAME,
        Item: {
          product_id: product.id,
          count,
        },
      }),
    );
  }

  console.log('Tables were filled successfully');
}

fillTables().catch((error) => {
  console.error('Failed to fill tables:', error);
  process.exit(1);
});