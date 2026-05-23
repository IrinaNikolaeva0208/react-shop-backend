import { S3Event } from 'aws-lambda';
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import csvParser from 'csv-parser';
import { Readable } from 'stream';
import { SendMessageCommand, SQSClient } from '@aws-sdk/client-sqs';

const s3Client = new S3Client({});
export const sqsClient = new SQSClient({});

const SQS_QUEUE_URL = process.env.SQS_QUEUE_URL!;

export const streamToRecords = (stream: Readable): Promise<Record<string, string>[]> => {
  return new Promise((resolve, reject) => {
    const records: Record<string, string>[] = [];

    stream
      .pipe(csvParser())
      .on('data', (record: Record<string, string>) => {
        console.log('Parsed CSV record:', record);
        records.push(record);
      })
      .on('end', () => {
        resolve(records);
      })
      .on('error', (error: Error) => {
        reject(error);
      });
  });
};

export const moveFileToParsed = async (bucket: string, key: string) => {
  const parsedKey = key.replace(/^uploaded\//, 'parsed/');

  await s3Client.send(
    new CopyObjectCommand({
      Bucket: bucket,
      CopySource: `${bucket}/${key}`,
      Key: parsedKey,
    }),
  );

  await s3Client.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    }),
  );

  console.log(`File moved from ${key} to ${parsedKey}`);
};

export const handler = async (event: S3Event) => {
  console.log('Incoming S3 event:', JSON.stringify(event));

  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));

    console.log(`Processing file: s3://${bucket}/${key}`);

    try {
      const object = await s3Client.send(
        new GetObjectCommand({
          Bucket: bucket,
          Key: key,
        }),
      );

      if (!object.Body || !(object.Body instanceof Readable)) {
        throw new Error('S3 object body is not a readable stream');
      }

      const records = await streamToRecords(object.Body);

      for (const record of records) {
        await sqsClient.send(
          new SendMessageCommand({
            QueueUrl: SQS_QUEUE_URL,
            MessageBody: JSON.stringify(record),
          }),
        );
      }

      await moveFileToParsed(bucket, key);
    } catch (error) {
      console.error(`Failed to parse file ${key}:`, error);
      throw error;
    }
  }
};