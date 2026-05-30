import { SQSEvent } from 'aws-lambda';
import { handler, isValidProduct, parseNumber } from '../../src/handlers/catalog-batch-process';

jest.mock('@aws-sdk/lib-dynamodb', () => {
  const actual = jest.requireActual('@aws-sdk/lib-dynamodb');

  return {
    ...actual,
    DynamoDBDocumentClient: {
      from: jest.fn(() => ({
        send: mockDynamoSend,
      })),
    },
  };
});

jest.mock('@aws-sdk/client-sns', () => {
  const actual = jest.requireActual('@aws-sdk/client-sns');

  return {
    ...actual,
    SNSClient: jest.fn(() => ({
      send: mockSnsSend,
    })),
  };
});

const mockDynamoSend = jest.fn();
const mockSnsSend = jest.fn();

describe('catalogBatchProcess', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    process.env.PRODUCTS_TABLE_NAME = 'products';
    process.env.STOCKS_TABLE_NAME = 'stocks';
    process.env.SNS_TOPIC_ARN = 'arn:aws:sns:eu-north-1:123456789012:createProductTopic';
  });

  it('should parse number', () => {
    expect(parseNumber('10')).toBe(10);
    expect(parseNumber(20)).toBe(20);
    expect(Number.isNaN(parseNumber('abc'))).toBe(true);
  });

  it('should validate product', () => {
    expect(
      isValidProduct({
        title: 'Phone',
        description: 'Smartphone',
        price: '100',
        count: '5',
      }),
    ).toBe(true);

    expect(
      isValidProduct({
        title: '',
        description: 'Smartphone',
        price: '-1',
        count: '5',
      }),
    ).toBe(false);
  });

  it('should create products from SQS records and publish SNS message', async () => {
    mockDynamoSend.mockResolvedValue({});
    mockSnsSend.mockResolvedValue({});

    const event: SQSEvent = {
      Records: [
        {
          body: JSON.stringify({
            title: 'Phone',
            description: 'Smartphone',
            price: '100',
            count: '5',
          }),
        } as any,
        {
          body: JSON.stringify({
            title: 'Laptop',
            description: 'Computer',
            price: '1000',
            count: '2',
          }),
        } as any,
      ],
    };

    const response = await handler(event);

    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body).createdProductsCount).toBe(2);
    expect(mockDynamoSend).toHaveBeenCalledTimes(2);
    expect(mockSnsSend).toHaveBeenCalledTimes(1);
  });
});