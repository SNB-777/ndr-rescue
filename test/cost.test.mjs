import test from 'node:test';
import assert from 'node:assert/strict';
import {costReport} from '../public/cost.js';

test('no spend or delivery evidence never becomes a zero cost rescue',()=>{
  assert.match(costReport('','',2),/Enter spend/);
  assert.match(costReport('12','',2),/₹6.00 per accepted recovery. Delivery cost unknown/);
  assert.match(costReport('12','0',2),/No confirmed/);
  assert.match(costReport('12','',0),/No accepted/);
  for(const count of ['-1','1.5','3']) assert.match(costReport('12',count,2),/Check/);
});
test('review threshold applies to confirmed deliveries only',()=>{
  assert.match(costReport('12','1',2),/₹12.00 per confirmed rescue. Above ₹10.*₹6.00/);
  assert.doesNotMatch(costReport('20','2',2),/Above/);
});
