import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as lambdaNodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as lambdaEventSources from 'aws-cdk-lib/aws-lambda-event-sources';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as snsSubscriptions from 'aws-cdk-lib/aws-sns-subscriptions';

export class ProductServiceStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const productsTable = dynamodb.Table.fromTableName(
      this,
      'ProductsTable',
      'products',
    );

    const stocksTable = dynamodb.Table.fromTableName(
      this,
      'StocksTable',
      'stocks',
    );

    const commonLambdaProps = {
      runtime: lambda.Runtime.NODEJS_20_X,
      environment: {
        PRODUCTS_TABLE_NAME: 'products',
        STOCKS_TABLE_NAME: 'stocks',
      },
    };

    const getProductsListLambda = new lambdaNodejs.NodejsFunction(
      this,
      'GetProductsListLambda',
      {
        functionName: 'getProductsList',
        entry: 'src/handlers/get-products-list.ts',
        handler: 'handler',
        ...commonLambdaProps,
      },
    );

    const getProductsByIdLambda = new lambdaNodejs.NodejsFunction(
      this,
      'GetProductsByIdLambda',
      {
        functionName: 'getProductsById',
        entry: 'src/handlers/get-products-by-id.ts',
        handler: 'handler',
        ...commonLambdaProps,
      },
    );

    const createProductLambda = new lambdaNodejs.NodejsFunction(
      this,
      'CreateProductLambda',
      {
        functionName: 'createProduct',
        entry: 'src/handlers/create-product.ts',
        handler: 'handler',
        ...commonLambdaProps,
      },
    );

    productsTable.grantReadData(getProductsListLambda);
    stocksTable.grantReadData(getProductsListLambda);

    productsTable.grantReadData(getProductsByIdLambda);
    stocksTable.grantReadData(getProductsByIdLambda);

    productsTable.grantWriteData(createProductLambda);
    stocksTable.grantWriteData(createProductLambda);

    const api = new apigateway.RestApi(this, 'ProductServiceApi', {
      restApiName: 'Product Service',
      description: 'Product Service API for AWS Shop',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: apigateway.Cors.DEFAULT_HEADERS,
      },
    });

    const products = api.root.addResource('products');

    products.addMethod(
      'GET',
      new apigateway.LambdaIntegration(getProductsListLambda),
    );

    products.addMethod(
      'POST',
      new apigateway.LambdaIntegration(createProductLambda),
    );

    products.addMethod(
      'PUT',
      new apigateway.LambdaIntegration(createProductLambda),
    );

    const product = products.addResource('{productId}');

    product.addMethod(
      'GET',
      new apigateway.LambdaIntegration(getProductsByIdLambda),
    );

    const catalogItemsQueue = new sqs.Queue(this, 'CatalogItemsQueue', {
      queueName: 'catalogItemsQueue',
    });

    const createProductTopic = new sns.Topic(this, 'CreateProductTopic', {
      topicName: 'createProductTopic',
    });

    createProductTopic.addSubscription(
      new snsSubscriptions.EmailSubscription('irina2002.nikolaeva@yandex.ru'),
    );

    createProductTopic.addSubscription(
      new snsSubscriptions.EmailSubscription('nikolaev.mailer@gmail.com', {
        filterPolicy: {
          count: sns.SubscriptionFilter.numericFilter({
            greaterThanOrEqualTo: 3,
          }),
        },
      }),
    );

    const catalogBatchProcessLambda = new lambdaNodejs.NodejsFunction(
      this,
      'CatalogBatchProcessLambda',
      {
        functionName: 'catalogBatchProcess',
        runtime: lambda.Runtime.NODEJS_20_X,
        entry: 'src/handlers/catalog-batch-process.ts',
        handler: 'handler',
        environment: {
          PRODUCTS_TABLE_NAME: 'products',
          STOCKS_TABLE_NAME: 'stocks',
          SNS_TOPIC_ARN: createProductTopic.topicArn,
        },
      },
    );

    catalogBatchProcessLambda.addEventSource(
      new lambdaEventSources.SqsEventSource(catalogItemsQueue, {
        batchSize: 5,
      }),
    );

    catalogItemsQueue.grantConsumeMessages(catalogBatchProcessLambda);
    createProductTopic.grantPublish(catalogBatchProcessLambda);

    productsTable.grantWriteData(catalogBatchProcessLambda);
    stocksTable.grantWriteData(catalogBatchProcessLambda);

    new cdk.CfnOutput(this, 'CatalogItemsQueueUrl', {
      value: catalogItemsQueue.queueUrl,
    });
    
    new cdk.CfnOutput(this, 'CatalogItemsQueueArn', {
      value: catalogItemsQueue.queueArn,
    });
    
    new cdk.CfnOutput(this, 'CreateProductTopicArn', {
      value: createProductTopic.topicArn,
    });

    new cdk.CfnOutput(this, 'ProductServiceApiUrl', {
      value: api.url,
    });
  }
}