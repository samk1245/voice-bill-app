import test from 'node:test';
import assert from 'node:assert/strict';
import { parseVoiceCommand, parseNumber, parseUnit } from '../../frontend/src/utils/nlpParser.js';

const SAMPLE_PRODUCTS = [
  { _id: 'prod_1', name: 'Basmati Rice', sku: 'RIC-01', price: 65, unit: 'kg', taxRate: 5, stock: 50 },
  { _id: 'prod_2', name: 'Amul Milk', sku: 'MLK-01', price: 30, unit: 'packet', taxRate: 0, stock: 40 },
  { _id: 'prod_3', name: 'Mustard Oil', sku: 'OIL-01', price: 150, unit: 'litre', taxRate: 5, stock: 25 },
  { _id: 'prod_4', name: 'Toor Dal', sku: 'DAL-01', price: 140, unit: 'kg', taxRate: 5, stock: 30 }
];

const SAMPLE_CUSTOMERS = [
  { _id: 'cust_1', name: 'Rahul', mobile: '9876543210' },
  { _id: 'cust_2', name: 'Priya', mobile: '9123456789' }
];

test('VoiceBill AI - Multilingual NLP Voice Parser', async (t) => {
  await t.test('should parse English and Hindi numbers & units accurately', () => {
    assert.equal(parseNumber('ek'), 1);
    assert.equal(parseNumber('paanch'), 5);
    assert.equal(parseNumber('twenty'), 20);
    assert.equal(parseUnit('kilos'), 'kg');
    assert.equal(parseUnit('packets'), 'packet');
    assert.equal(parseUnit('litres'), 'litre');
  });

  await t.test('should parse compound sentence with multiple items, prices, units, and percentage discount', () => {
    const cmd = 'Add 2 kilos of rice at 60 rupees per kilo, 3 packets of milk at 30 rupees each, and apply a 5 percent discount';
    const result = parseVoiceCommand(cmd, SAMPLE_PRODUCTS, SAMPLE_CUSTOMERS);

    assert.equal(result.intent, 'billing_items');
    assert.equal(result.items.length, 2);

    assert.equal(result.items[0].name, 'Basmati Rice');
    assert.equal(result.items[0].quantity, 2);
    assert.equal(result.items[0].unit, 'kg');
    assert.equal(result.items[0].price, 60);

    assert.equal(result.items[1].name, 'Amul Milk');
    assert.equal(result.items[1].quantity, 3);
    assert.equal(result.items[1].unit, 'packet');
    assert.equal(result.items[1].price, 30);

    assert.deepEqual(result.discount, { discountType: 'percentage', value: 5 });
  });

  await t.test('should parse Hinglish multi-item billing with aliases', () => {
    const cmd = 'do kilo chawal aur ek litre sarson tel';
    const result = parseVoiceCommand(cmd, SAMPLE_PRODUCTS, SAMPLE_CUSTOMERS);

    assert.equal(result.intent, 'billing_items');
    assert.equal(result.items.length, 2);
    assert.equal(result.items[0].name, 'Basmati Rice');
    assert.equal(result.items[0].quantity, 2);
    assert.equal(result.items[1].name, 'Mustard Oil');
    assert.equal(result.items[1].quantity, 1);
  });

  await t.test('should handle "Remove the last product" and "Apply 10% discount" and "Generate the final bill"', () => {
    const removeRes = parseVoiceCommand('Remove the last product', SAMPLE_PRODUCTS, SAMPLE_CUSTOMERS);
    assert.equal(removeRes.intent, 'remove_last_item');

    const discountRes = parseVoiceCommand('Apply 10% discount', SAMPLE_PRODUCTS, SAMPLE_CUSTOMERS);
    assert.equal(discountRes.intent, 'apply_discount');
    assert.equal(discountRes.discountType, 'percentage');
    assert.equal(discountRes.value, 10);

    const finalizeRes = parseVoiceCommand('Generate the final bill', SAMPLE_PRODUCTS, SAMPLE_CUSTOMERS);
    assert.equal(finalizeRes.intent, 'action');
    assert.equal(finalizeRes.action, 'confirm_bill');
  });

  await t.test('should correct minor speech recognition typos using fuzzy matching', () => {
    const result = parseVoiceCommand('Add 2 kg bsamati', SAMPLE_PRODUCTS, SAMPLE_CUSTOMERS);
    assert.equal(result.intent, 'billing_items');
    assert.equal(result.items.length, 1);
    assert.equal(result.items[0].name, 'Basmati Rice');
    assert.equal(result.items[0].correctedFrom, 'bsamati');
  });

  await t.test('should extract customer name and mobile from voice command', () => {
    const result = parseVoiceCommand('Create an invoice for Rahul', SAMPLE_PRODUCTS, SAMPLE_CUSTOMERS);
    assert.equal(result.intent, 'customer_set');
    assert.equal(result.customerName, 'Rahul');
    assert.equal(result.customerPhone, '9876543210');
  });
});
