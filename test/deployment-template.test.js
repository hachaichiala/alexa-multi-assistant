'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const template = require('../template.json');

test('defines an AWS SAM Lambda function with the supported Node.js runtime', () => {
  const fn = template.Resources.RamadanAssistantFunction;
  assert.equal(fn.Type, 'AWS::Serverless::Function');
  assert.equal(fn.Properties.Runtime, 'nodejs22.x');
  assert.equal(fn.Properties.Handler, 'lambda/index.handler');
  assert.equal(fn.Properties.MemorySize, 256);
  assert.equal(fn.Properties.Timeout, 10);
});

test('provisions the DynamoDB user settings table with the adapter partition key', () => {
  const table = template.Resources.UserSettingsTable;
  assert.equal(table.Type, 'AWS::DynamoDB::Table');
  assert.equal(table.Properties.BillingMode, 'PAY_PER_REQUEST');
  assert.deepEqual(table.Properties.KeySchema, [{ AttributeName: 'id', KeyType: 'HASH' }]);
  assert.equal(table.Properties.SSESpecification.SSEEnabled, true);
});

test('limits Lambda database permissions to the user settings table operations', () => {
  const policy = template.Resources.RamadanAssistantFunction.Properties.Policies[0];
  assert.deepEqual(policy.Statement[0].Action, [
    'dynamodb:GetItem', 'dynamodb:PutItem', 'dynamodb:UpdateItem'
  ]);
  assert.deepEqual(policy.Statement[0].Resource, {
    'Fn::GetAtt': ['UserSettingsTable', 'Arn']
  });
});

test('restricts invocation permission to the configured Alexa skill ID', () => {
  const permission = template.Resources.AlexaSkillPermission;
  assert.equal(permission.Type, 'AWS::Lambda::Permission');
  assert.equal(permission.Properties.Principal, 'alexa-appkit.amazon.com');
  assert.deepEqual(permission.Properties.EventSourceToken, { Ref: 'AlexaSkillId' });
  assert.match(template.Parameters.AlexaSkillId.AllowedPattern, /amzn1/);
});

test('exports the Lambda ARN and DynamoDB table name for Alexa setup', () => {
  assert.deepEqual(template.Outputs.LambdaFunctionArn.Value, {
    'Fn::GetAtt': ['RamadanAssistantFunction', 'Arn']
  });
  assert.deepEqual(template.Outputs.UserSettingsTableName.Value, {
    Ref: 'UserSettingsTable'
  });
});
