import {
    APIGatewayAuthorizerResult,
    APIGatewayTokenAuthorizerEvent,
} from 'aws-lambda';
  
type Effect = 'Allow' | 'Deny';
  
const generatePolicy = (
    principalId: string,
    effect: Effect,
    resource: string,
): APIGatewayAuthorizerResult => {
    return {
        principalId,
        policyDocument: {
        Version: '2012-10-17',
        Statement: [
            {
            Action: 'execute-api:Invoke',
            Effect: effect,
            Resource: resource,
            },
        ],
        },
    };
};
  
const parseBasicToken = (authorizationToken: string) => {
    const [scheme, encodedCredentials] = authorizationToken.split(' ');

    if (scheme !== 'Basic' || !encodedCredentials) {
        return null;
    }

    const decodedCredentials = Buffer.from(
        encodedCredentials,
        'base64',
    ).toString('utf-8');

    const [login, password] = decodedCredentials.split(':');

    if (!login || !password) {
        return null;
    }

    return {
        login,
        password,
    };
};
  
export const handler = async (
    event: APIGatewayTokenAuthorizerEvent,
): Promise<APIGatewayAuthorizerResult> => {
    console.log('Authorization event:', JSON.stringify(event));

    const authorizationToken = event.authorizationToken;
    const methodArn = event.methodArn;

    if (!authorizationToken) {
        console.warn('Authorization token is missing');
        throw new Error('Unauthorized');
    }

    const credentials = parseBasicToken(authorizationToken);

    if (!credentials) {
        console.warn('Invalid authorization token format');
        return generatePolicy('user', 'Deny', methodArn);
    }

    const { login, password } = credentials;
    const expectedPassword = process.env[login];

    if (!expectedPassword || expectedPassword !== password) {
        console.warn(`Access denied for user: ${login}`);
        return generatePolicy(login, 'Deny', methodArn);
    }

    console.log(`Access allowed for user: ${login}`);

    return generatePolicy(login, 'Allow', methodArn);
};