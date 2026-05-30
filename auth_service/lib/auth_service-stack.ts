import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as lambdaNodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as dotenv from 'dotenv';

dotenv.config();

export class AuthorizationServiceStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const logins = Object.fromEntries(
      Object.entries(process.env)
        .filter(([key]) => key.startsWith('LOGIN_'))
        .map(([key, value]) => [key.replace("LOGIN_", ""), value])
    ) as {[key: string]: string}

    const basicAuthorizerLambda = new lambdaNodejs.NodejsFunction(
      this,
      'BasicAuthorizerLambda',
      {
        functionName: 'basicAuthorizer',
        runtime: lambda.Runtime.NODEJS_20_X,
        entry: 'src/handlers/basic-authorizer.ts',
        handler: 'handler',
        environment: {
         ...logins,
        },
      },
    );

    new cdk.CfnOutput(this, 'BasicAuthorizerLambdaArn', {
      value: basicAuthorizerLambda.functionArn,
    });

    new cdk.CfnOutput(this, 'BasicAuthorizerLambdaName', {
      value: basicAuthorizerLambda.functionName,
    });
  }
}