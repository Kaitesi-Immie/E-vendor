const express = require('express');
const router = express.Router();
const Product = require('../models/productModel');

// Get vendor dashboard
router.get('/', async (req, res) => {
  try {
    const products = await Product.find().sort({ createdAt: -1 });
    const insights = await getInsights();

    res.render('vendor', {
      products,
      insights,
      alert: null
    });
  } catch (error) {
    console.error('Error loading dashboard:', error);
    res.status(500).render('vendor', {
      products: [],
      insights: {},
      alert: { type: 'error', message: 'Error loading dashboard' }
    });
  }
});

// Add new product
router.post('/products', async (req, res) => {
  try {
    const { name, description, price, quantity, category, sku } = req.body;

    if (!name || !description || !price || !quantity || !category || !sku) {
      const products = await Product.find().sort({ createdAt: -1 });
      return res.render('vendor', {
        products,
        insights: await getInsights(),
        alert: { type: 'error', message: 'All fields are required' }
      });
    }

    const existingProduct = await Product.findOne({ sku });
    if (existingProduct) {
      const products = await Product.find().sort({ createdAt: -1 });
      return res.render('vendor', {
        products,
        insights: await getInsights(),
        alert: { type: 'error', message: 'SKU already exists' }
      });
    }

    const product = new Product({
      name,
      description,
      price: parseFloat(price),
      quantity: parseInt(quantity),
      category,
      sku
    });

    await product.save();

    const products = await Product.find().sort({ createdAt: -1 });
    res.render('vendor', {
      products,
      insights: await getInsights(),
      alert: { type: 'success', message: 'Product added successfully!' }
    });

  } catch (error) {
    console.error('Error adding product:', error);
    const products = await Product.find().sort({ createdAt: -1 });
    res.render('vendor', {
      products,
      insights: await getInsights(),
      alert: { type: 'error', message: 'Error adding product' }
    });
  }
});

// Delete product
router.post('/products/:id/delete', async (req, res) => {
  try {
    await Product.findByIdAndDelete(req.params.id);
    const products = await Product.find().sort({ createdAt: -1 });
    res.render('vendor', {
      products,
      insights: await getInsights(),
      alert: { type: 'success', message: 'Product deleted successfully!' }
    });
  } catch (error) {
    console.error('Error deleting product:', error);
    const products = await Product.find().sort({ createdAt: -1 });
    res.render('vendor', {
      products,
      insights: await getInsights(),
      alert: { type: 'error', message: 'Error deleting product' }
    });
  }
});

async function getInsights() {
  const totalProducts = await Product.countDocuments();
  const outOfStockCount = await Product.countDocuments({ status: 'out-of-stock' });
  const lowStockCount = await Product.countDocuments({ status: 'low-stock' });

  const totalRevenue = await Product.aggregate([
    { $match: { status: { $ne: 'out-of-stock' } } },
    { $project: { revenue: { $multiply: ['$price', '$quantity'] } } },
    { $group: { _id: null, total: { $sum: '$revenue' } } }
  ]);

  const capitalInStock = totalRevenue.length > 0 ? totalRevenue[0].total : 0;
  const expectedRevenue = capitalInStock * 0.3;
  const realizedRevenue = capitalInStock * 0.7;

  return {
    totalRevenue: realizedRevenue,
    expectedRevenue,
    capitalInStock,
    outOfStock: outOfStockCount,
    totalProducts,
    lowStock: lowStockCount
  };
}

module.exports = router;
