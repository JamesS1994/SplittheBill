const test = require('node:test'), assert = require('node:assert');
const { parse } = require('../reader.js');
test('quantities, service and total', () => {
  const r = parse('The Copper Pot\n12 High Street\nTable 4\n4 Peroni 23.00\n2x Margherita £22.00\nSea bass E19.50\nTiramisu x3 22.50\nSubtotal 87.00\nService charge 12.5% 10.88\nTotal £97.88\nVisa 97.88\nVAT @ 20% 14.50');
  assert.deepEqual(r.items, [{ qty: 4, name: 'Peroni', lineTotal: 23 }, { qty: 2, name: 'Margherita', lineTotal: 22 }, { qty: 1, name: 'Sea bass', lineTotal: 19.5 }, { qty: 3, name: 'Tiramisu', lineTotal: 22.5 }]);
  assert.equal(r.service, 10.88); assert.equal(r.total, 97.88); assert.equal(r.place, 'The Copper Pot'); assert.equal(r.currency, '£');
});
test('unit price and line total columns', () => assert.deepEqual(parse('4 Peroni 5.75 23.00').items, [{ qty: 4, name: 'Peroni', lineTotal: 23 }]));
test('bill that prints only the price of one', () => assert.deepEqual(parse('4 Peroni 5.75\n1 Pie 12.00\nTotal 35.00').items.map(i => i.lineTotal), [23, 12]));
test('discount comes off', () => { const r = parse('Pie 12.00\nDiscount -2.00\nTotal 10.00'); assert.equal(r.adjustments, -2); assert.equal(r.items.length, 1); });
test('name on one line, price on the next', () => assert.deepEqual(parse('2 Flat iron steak\n@ 14.00 28.00').items, [{ qty: 2, name: 'Flat iron steak', lineTotal: 28 }]));
test('text with no prices', () => assert.equal(parse('hello there\nnothing here').items.length, 0));
