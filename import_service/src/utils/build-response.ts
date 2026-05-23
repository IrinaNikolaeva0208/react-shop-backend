export const buildResponse = (statusCode: number, body: string | object) => ({
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Credentials': true,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });