import { Readable } from 'stream';
import { CopyObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';

jest.mock('@aws-sdk/client-s3', () => {
  const originalModule = jest.requireActual('@aws-sdk/client-s3');

  return {
    ...originalModule,
    S3Client: jest.fn(() => ({
      send: mockSend,
    })),
  };
});

const mockSend = jest.fn();

import {
  handler,
  moveFileToParsed,
  streamToRecords,
} from '../src/handlers/import-file-parser';

describe('importFileParser', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('streamToRecords', () => {
    it('should parse CSV stream', async () => {
      const csv =
        'title,description,price,count\nPhone,Smartphone,100,5\n';

      const stream = Readable.from([csv]);

      const records = await streamToRecords(stream);

      expect(records).toEqual([
        {
          title: 'Phone',
          description: 'Smartphone',
          price: '100',
          count: '5',
        },
      ]);
    });
  });

  describe('moveFileToParsed', () => {
    it('should copy and delete file', async () => {
      mockSend.mockResolvedValue({});

      await moveFileToParsed(
        'test-bucket',
        'uploaded/products.csv',
      );

      expect(mockSend).toHaveBeenCalledTimes(2);

      expect(mockSend.mock.calls[0][0]).toBeInstanceOf(
        CopyObjectCommand,
      );

      expect(mockSend.mock.calls[1][0]).toBeInstanceOf(
        DeleteObjectCommand,
      );
    });
  });

  describe('handler', () => {
    it('should process uploaded csv file', async () => {
      const csv =
        'title,description,price,count\nPhone,Smartphone,100,5\n';

      const stream = Readable.from([csv]);

      mockSend
        .mockResolvedValueOnce({
          Body: stream,
        })
        .mockResolvedValueOnce({})
        .mockResolvedValueOnce({});

      await handler({
        Records: [
          {
            s3: {
              bucket: {
                name: 'test-bucket',
              },
              object: {
                key: 'uploaded/products.csv',
              },
            },
          },
        ],
      } as any);

      expect(mockSend.mock.calls[0][0]).toBeInstanceOf(
        GetObjectCommand,
      );

      expect(mockSend.mock.calls[1][0]).toBeInstanceOf(
        CopyObjectCommand,
      );

      expect(mockSend.mock.calls[2][0]).toBeInstanceOf(
        DeleteObjectCommand,
      );
    });
  });
});