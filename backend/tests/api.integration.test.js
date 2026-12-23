import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import jwt from 'jsonwebtoken';

import storeRoutes from '../routes/storeRoutes.js';
import productRoutes from '../routes/productRoutes.js';
import orderRoutes from '../routes/orderRoutes.js';
import customerRoutes from '../routes/customerRoutes.js';
import { User } from '../models/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbFallbackPath = path.resolve(__dirname, '../config/db_fallback.json');
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_for_local_development_only';

function buildTestApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/stores', storeRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/customers', customerRoutes);
  return app;
}

test('VoiceBill AI - API Integration & Multi-Shop Isolation Tests', async (t) => {
  const originalDbContent = fs.readFileSync(dbFallbackPath, 'utf8');
  const app = buildTestApp();
  const server = app.listen(0);
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  let tokenA, tokenB;
  let storeAId, storeBId;
  let productAId, orderAId;

  t.after(() => {
    server.close();
    // Restore original JSON sandbox state so tests leave zero side effects
    fs.writeFileSync(dbFallbackPath, originalDbContent, 'utf8');
  });

  // Seed two distinct shop owners
  const userA = await User.create({
    name: 'Shop Owner A',
    email: `ownerA_${Date.now()}@test.local`,
    password: 'password123',
    role: 'Owner'
  });
  const userB = await User.create({
    name: 'Shop Owner B',
    email: `ownerB_${Date.now()}@test.local`,
    password: 'password123',
    role: 'Owner'
  });

  tokenA = jwt.sign({ id: userA._id, email: userA.email, role: userA.role }, JWT_SECRET, { expiresIn: '1h' });
  tokenB = jwt.sign({ id: userB._id, email: userB.email, role: userB.role }, JWT_SECRET, { expiresIn: '1h' });

  await t.test('should reject unauthenticated API requests with 401', async () => {
    const res = await fetch(`${baseUrl}/api/stores/my-stores`);
    assert.equal(res.status, 401);
  });

  await t.test('should allow Owner A and Owner B to create isolated stores', async () => {
    const resA = await fetch(`${baseUrl}/api/stores/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ name: 'Alpha Kirana Store', category: 'Kirana & Grocery' })
    });
    assert.equal(resA.status, 201);
    const dataA = await resA.json();
    storeAId = dataA._id;

    const resB = await fetch(`${baseUrl}/api/stores/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB}` },
      body: JSON.stringify({ name: 'Beta Pharmacy', category: 'Medical & Pharmacy' })
    });
    assert.equal(resB.status, 201);
    const dataB = await resB.json();
    storeBId = dataB._id;
    assert.notEqual(storeAId, storeBId);
  });

  await t.test('should create product in Store A and block Owner B from accessing Store A data (403)', async () => {
    const addProd = await fetch(`${baseUrl}/api/products/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        storeId: storeAId,
        name: 'Test Basmati Rice',
        price: 100,
        costPrice: 80,
        taxRate: 5,
        stock: 20,
        unit: 'kg'
      })
    });
    assert.equal(addProd.status, 201);
    const prod = await addProd.json();
    productAId = prod._id;

    // Owner B attempts to read Store A's products
    const crossRead = await fetch(`${baseUrl}/api/products/store/${storeAId}`, {
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    assert.equal(crossRead.status, 403);

    // Owner B attempts to read Store A's orders
    const crossOrders = await fetch(`${baseUrl}/api/orders/store/${storeAId}`, {
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    assert.equal(crossOrders.status, 403);

    // Owner B attempts to delete Store A's product
    const crossDelete = await fetch(`${baseUrl}/api/products/${productAId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    assert.equal(crossDelete.status, 403);
  });

  await t.test('should create verified invoice, calculate 5% GST, and deduct inventory', async () => {
    const res = await fetch(`${baseUrl}/api/orders/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({
        storeId: storeAId,
        customerName: 'Test Buyer',
        paymentMethod: 'UPI',
        items: [{ productId: productAId, name: 'Test Basmati Rice', price: 100, quantity: 3, taxRate: 5 }]
      })
    });
    assert.equal(res.status, 201);
    const order = await res.json();
    orderAId = order._id;

    assert.equal(order.subtotal, 300);
    assert.equal(order.tax, 15);
    assert.equal(order.totalAmount, 315);
    assert.equal(order.paymentStatus, 'Paid');

    // Verify stock deducted from 20 -> 17
    const prodListRes = await fetch(`${baseUrl}/api/products/store/${storeAId}`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    const prodList = await prodListRes.json();
    const updatedProd = prodList.find(p => p._id === productAId);
    assert.equal(updatedProd.stock, 17);
  });

  await t.test('should cancel invoice and automatically restore deducted inventory', async () => {
    const cancelRes = await fetch(`${baseUrl}/api/orders/${orderAId}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenA}` },
      body: JSON.stringify({ status: 'Cancelled', reason: 'Integration test cancellation' })
    });
    assert.equal(cancelRes.status, 200);
    const cancelled = await cancelRes.json();
    assert.equal(cancelled.status, 'Cancelled');

    // Verify stock restored from 17 -> 20
    const prodListRes = await fetch(`${baseUrl}/api/products/store/${storeAId}`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    const prodList = await prodListRes.json();
    const restoredProd = prodList.find(p => p._id === productAId);
    assert.equal(restoredProd.stock, 20);
  });
});
