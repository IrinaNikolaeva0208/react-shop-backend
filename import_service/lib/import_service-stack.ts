import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as lambdaNodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as s3Notifications from 'aws-cdk-lib/aws-s3-notifications';

export class ImportServiceStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const basicAuthorizerArn = this.node.tryGetContext('basicAuthorizerArn');

    if (!basicAuthorizerArn) {
      throw new Error('basicAuthorizerArn context value is required');
    }

    const basicAuthorizerLambda = lambda.Function.fromFunctionArn(
      this,
      'BasicAuthorizerLambda',
      basicAuthorizerArn,
    );

    const basicAuthorizer = new apigateway.TokenAuthorizer(
      this,
      'BasicAuthorizer',
      {
        handler: basicAuthorizerLambda,
        identitySource: apigateway.IdentitySource.header('Authorization'),
        authorizerName: 'basicAuthorizer',
      },
    );

    const importBucketName =
      this.node.tryGetContext('importBucketName') ?? 'import-service-bucket-123';

      const catalogItemsQueueArn =
      this.node.tryGetContext('catalogItemsQueueArn');
    
    if (!catalogItemsQueueArn) {
      throw new Error('catalogItemsQueueArn context value is required');
    }
    
    const catalogItemsQueue = sqs.Queue.fromQueueArn(
      this,
      'CatalogItemsQueue',
      catalogItemsQueueArn,
    );

    const catalogItemsQueueUrl =
      this.node.tryGetContext('catalogItemsQueueUrl');

    if (!catalogItemsQueueUrl) {
      throw new Error('catalogItemsQueueUrl context value is required');
    }

    const importBucket = s3.Bucket.fromBucketName(
      this,
      'ImportBucket',
      importBucketName,
    );

    const importProductsFileLambda = new lambdaNodejs.NodejsFunction(
      this,
      'ImportProductsFileLambda',
      {
        functionName: 'importProductsFile',
        runtime: lambda.Runtime.NODEJS_20_X,
        entry: 'src/handlers/import-products-file.ts',
        handler: 'handler',
        environment: {
          BUCKET_NAME: importBucket.bucketName,
        },
      },
    );

    const importFileParserLambda = new lambdaNodejs.NodejsFunction(
      this,
      'ImportFileParserLambda',
      {
        functionName: 'importFileParser',
        runtime: lambda.Runtime.NODEJS_20_X,
        entry: 'src/handlers/import-file-parser.ts',
        handler: 'handler',
        environment: {
          SQS_QUEUE_URL: catalogItemsQueue.queueUrl,
        },
      },
    );

    catalogItemsQueue.grantSendMessages(importFileParserLambda);

    importBucket.grantPut(importProductsFileLambda);

    importBucket.grantRead(importFileParserLambda);
    importBucket.grantPut(importFileParserLambda);
    importBucket.grantDelete(importFileParserLambda);

    importBucket.addEventNotification(
      s3.EventType.OBJECT_CREATED,
      new s3Notifications.LambdaDestination(importFileParserLambda),
      {
        prefix: 'uploaded/',
      },
    );

    const api = new apigateway.RestApi(this, 'ImportServiceApi', {
      restApiName: 'Import Service',
      description: 'Import Service API for AWS Shop',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: [
          'Content-Type',
          'Authorization',
          'X-Amz-Date',
          'X-Api-Key',
          'X-Amz-Security-Token',
        ],
      },
    });

    const importResource = api.root.addResource('import');

    importResource.addMethod(
      'GET',
      new apigateway.LambdaIntegration(importProductsFileLambda),
      {
        authorizer: basicAuthorizer,
        authorizationType: apigateway.AuthorizationType.CUSTOM,
        requestParameters: {
          'method.request.querystring.name': true,
        },
      },
    );

    new cdk.CfnOutput(this, 'ImportServiceApiUrl', {
      value: api.url,
    });

    new cdk.CfnOutput(this, 'ImportServiceImportUrl', {
      value: `${api.url}import`,
    });
  }
}