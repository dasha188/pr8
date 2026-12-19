import test from 'node:test';
import assert from 'node:assert/strict';
import {calculatePrice} from '../src/domain/pricing.js';
import {isCalendarDate,validateStep,overlaps,freeStart,firstIncomplete} from '../src/domain/validation.js';
const room={id:2,hourlyRate:1200,capacity:6,services:['projector']};
const services=[{id:'projector',price:500}];
const tariffs={openHour:9,closeHour:20,minHours:1,maxHours:8,weekendFactor:1.2,discountFromHours:4,discountRate:.1};
const meta={today:'2026-01-01'};
const base={spaceId:2,date:'2026-01-02',startHour:9,hours:3,people:2,serviceIds:[]};
test('три примера из лекции',()=>{
  assert.equal(calculatePrice(room,base,services,tariffs).total,3600);
  assert.equal(calculatePrice(room,{...base,hours:4},services,tariffs).total,4320);
  assert.equal(calculatePrice(room,{...base,date:'2026-01-03',hours:4,serviceIds:['projector']},services,tariffs).total,5684);
});
test('дата, целые числа, границы и услуги',()=>{
  assert.equal(isCalendarDate('2026-02-29'),false);
  assert.equal(isCalendarDate('2028-02-29'),true);
  assert.equal(validateStep(4,base,room,meta,tariffs).valid,true);
  for(const invalid of [{date:'2025-12-31'},{date:'2026-04-31'},{startHour:20},{startHour:19,hours:2},{hours:0},{hours:9},{hours:1.5},{people:0},{people:7},{serviceIds:['board']},{serviceIds:['projector','projector']}])
    assert.equal(validateStep(4,{...base,...invalid},room,meta,tariffs).valid,false);
  assert.equal(firstIncomplete({...base,date:''},room,meta,tariffs),2);
  assert.equal(firstIncomplete({...base,serviceIds:['board']},room,meta,tariffs),3);
});
test('полуоткрытые интервалы',()=>{
  const b={startHour:12,hours:2};
  assert.equal(overlaps({startHour:11,hours:1},b),false);
  assert.equal(overlaps({startHour:11,hours:2},b),true);
  assert.equal(overlaps({startHour:14,hours:1},b),false);
  assert.equal(freeStart(2,[b],tariffs),9);
});
