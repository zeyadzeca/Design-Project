import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as dto from '../src/modules/approvals/dto/approval.dto';

test('Rejection requires a reason; approval does not', () => {
  const schema: any = Object.values(dto).find((v: any) => v?.safeParse && v.safeParse({ decision: 'APPROVED' }).success);
  assert.ok(schema);
  assert.equal(schema.safeParse({ decision: 'REJECTED' }).success, false);
  assert.equal(schema.safeParse({ decision: 'REJECTED', comments: 'Room needed for exam' }).success, true);
  assert.equal(schema.safeParse({ decision: 'APPROVED' }).success, true);
});
