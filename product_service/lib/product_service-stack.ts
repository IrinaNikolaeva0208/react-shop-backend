import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as lambda from 'aws-cdk-lib/aws-lambda-nodejs';
import * as runtime from 'aws-cdk-lib/aws-lambda';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';

export class ProductServiceStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const getProductsListLambda = new lambda.NodejsFunction(this, 'GetProductsListLambda', {
      functionName: 'getProductsList',
      runtime: runtime.Runtime.NODEJS_20_X,
      entry: 'src/handlers/get-products-list.ts',
      handler: 'handler',
    });

    const getProductsByIdLambda = new lambda.NodejsFunction(this, 'GetProductsByIdLambda', {
      functionName: 'getProductsById',
      runtime: runtime.Runtime.NODEJS_20_X,
      entry: 'src/handlers/get-products-by-id.ts',
      handler: 'handler',
    });

    const api = new apigateway.RestApi(this, 'ProductServiceApi', {
      restApiName: 'Product Service',
      description: 'Product Service API for AWS Shop',
      defaultCorsPreflightOptions: {
        allowOrigins: apigateway.Cors.ALL_ORIGINS,
        allowMethods: apigateway.Cors.ALL_METHODS,
        allowHeaders: ['Content-Type', 'Authorization'],
      },
    });

    const products = api.root.addResource('products');

    products.addMethod(
      'GET',
      new apigateway.LambdaIntegration(getProductsListLambda),
    );

    const product = products.addResource('{productId}');

    product.addMethod(
      'GET',
      new apigateway.LambdaIntegration(getProductsByIdLambda),
    );

    new cdk.CfnOutput(this, 'ProductServiceApiUrl', {
      value: api.url,
    });
  }
}