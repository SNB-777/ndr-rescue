import test from 'node:test';
import assert from 'node:assert/strict';
import {charts,outcome,slices} from '../public/insights.js';

test('only verified reattempts and address changes count as fixes',()=>{
  const resolved={status:'resolved',resolvedAt:1000};
  assert.equal(outcome({...resolved,lastAction:'reattempt'}),'fixed');
  assert.equal(outcome({...resolved,lastAction:'address_update'}),'fixed');
  assert.equal(outcome({...resolved,lastAction:'rto'}),'returned');
  assert.equal(outcome({...resolved,lastAction:'prepaid'}),'other');
  assert.equal(outcome({status:'payment_pending',lastAction:'prepaid'}),'payment');
  assert.equal(outcome({status:'human',uncertain:true,lastAction:'reattempt'}),'review');
  assert.equal(outcome({status:'stopped',resolvedAt:1000}),'stopped');
  assert.equal(outcome({status:'writing',lastAction:'reattempt'}),'active');
});

test('chart counts match drill-downs, including unknown issues and refreshed records',()=>{
  const rows=[
    {reason:'address',status:'human',lang:'ta'},
    {reason:'address',status:'waiting',lang:'hi'},
    {reason:'<img src=x>',status:'human',lang:'hi'}
  ];
  const labels={reason:{address:'Address'},lang:{ta:'Tamil',hi:'Hindi'}};
  for(const field of ['reason','lang','outcome']){
    const groups=slices(rows,field,labels[field]);
    assert.equal(groups.reduce((n,g)=>n+g.count,0),rows.length);
    for(const g of groups)assert.deepEqual(rows.filter(g.matches),g.rows);
  }
  const review=slices(rows,'outcome').find(s=>s.value==='review');
  assert.equal(review.count,2);
  assert.equal(review.matches({...rows[0],status:'waiting'}),false);
  assert.doesNotMatch(charts(rows,'reason',labels.reason),/<img/);
});

test('empty and single-outcome pages render without invalid chart values',()=>{
  assert.match(charts([],'reason',{}),/No shipments/);
  const single=charts([{lang:'hi',status:'waiting'}],'lang',{hi:'Hindi'});
  assert.match(single,/Hindi/);
  assert.match(single,/100%/);
  assert.doesNotMatch(single,/NaN|undefined|conic-gradient/);
});
