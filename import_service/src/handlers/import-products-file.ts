import { APIGatewayProxyEvent } from 'aws-lambda';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { buildResponse } from '../utils/build-response';

const s3Client = new S3Client({});

const BUCKET_NAME = process.env.BUCKET_NAME!;
const SIGNED_URL_EXPIRES_IN = 60;

export const handler = async (event: APIGatewayProxyEvent) => {
  console.log('Incoming request:', JSON.stringify(event));

  try {
    const fileName = event.queryStringParameters?.name;

    if (!fileName) {
      return buildResponse(400, {
        message: 'File name is required',
      });
    }

    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: `uploaded/${fileName}`,
      ContentType: 'text/csv',
    });

    const signedUrl = await getSignedUrl(s3Client, command, {
      expiresIn: SIGNED_URL_EXPIRES_IN,
    });

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'text/plain',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Credentials': true,
      },
      body: signedUrl,
    };
  } catch (error) {
    console.error('importProductsFile error:', error);

    return buildResponse(500, {
      message: 'Internal server error',
    });
  }
};