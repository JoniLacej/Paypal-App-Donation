const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

const paypal = require('@paypal/checkout-server-sdk');

const app = express();
const PORT = process.env.PORT || 3000;
const PAYMENTS_FILE = path.join(__dirname, 'payments.json');

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));

// PayPal environment
function environment() {
  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
  const mode = process.env.PAYPAL_MODE || 'sandbox';

  if (mode === 'sandbox') {
    return new paypal.core.SandboxEnvironment(clientId, clientSecret);
  } else {
    return new paypal.core.LiveEnvironment(clientId, clientSecret);
  }
}

// PayPal client
function client() {
  return new paypal.core.PayPalHttpClient(environment());
}

// Initialize payments file if it doesn't exist
if (!fs.existsSync(PAYMENTS_FILE)) {
  fs.writeFileSync(PAYMENTS_FILE, JSON.stringify([], null, 2));
}

// Save payment
function savePayment(paymentData) {
  try {
    const payments = JSON.parse(fs.readFileSync(PAYMENTS_FILE, 'utf8'));
    payments.push({
      ...paymentData,
      timestamp: new Date().toISOString()
    });
    fs.writeFileSync(PAYMENTS_FILE, JSON.stringify(payments, null, 2));
  } catch (error) {
    console.error('Error saving payment:', error);
  }
}

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Paypal Client ID client-side 
app.get('/api/paypal-client-id', (req, res) => {
  res.json({ clientId: process.env.PAYPAL_CLIENT_ID || '' });
});

//  PayPal order
app.post('/api/create-order', async (req, res) => {
  try {
    const { amount, currency = 'EUR', name } = req.body;

    if (!amount || isNaN(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Invalid donation amount' });
    }

    const request = new paypal.orders.OrdersCreateRequest();
    request.prefer("return=representation");
    request.requestBody({
      intent: 'CAPTURE',
      purchase_units: [{
        amount: {
          currency_code: currency,
          value: amount.toString()
        },
        description: `Donation${name ? ` from ${name}` : ''}`
      }],
      application_context: {
        brand_name: 'Donation App',
        landing_page: 'NO_PREFERENCE',
        user_action: 'PAY_NOW',
        return_url: `${req.protocol}://${req.get('host')}/success.html`,
        cancel_url: `${req.protocol}://${req.get('host')}/cancel.html`
      }
    });

    const order = await client().execute(request);
    
    // URL approval
    const approvalUrl = order.result.links?.find(link => link.rel === 'approve')?.href || null;
    
    res.json({ 
      orderId: order.result.id,
      approvalUrl: approvalUrl
    });
  } catch (error) {
    console.error('Error creating order:', error);
    
    // Authentication errors
    let errorMessage = 'Failed to create order';
    if (error.message && error.message.includes('invalid_client')) {
      errorMessage = 'PayPal credentials are invalid. Please check your .env file and ensure PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET are set correctly.';
    } else if (error.message && error.message.includes('Client Authentication')) {
      errorMessage = 'PayPal authentication failed. Please verify your Client ID and Secret in the .env file.';
    } else if (error.message) {
      errorMessage = error.message;
    }
    
    res.status(500).json({ error: errorMessage, details: error.message });
  }
});

// PayPal order capture
app.post('/api/capture-order', async (req, res) => {
  try {
    const { orderId, name, amount, currency } = req.body;

    if (!orderId) {
      return res.status(400).json({ error: 'Order ID is required' });
    }

    
    let orderDetails;
    try {
      const getOrderRequest = new paypal.orders.OrdersGetRequest(orderId);
      orderDetails = await client().execute(getOrderRequest);
    } catch (error) {
      console.error('Error getting order details:', error);
      return res.status(500).json({ 
        success: false,
        error: 'Failed to get order details', 
        details: error.message 
      });
    }

    const orderResult = orderDetails.result;
    const orderStatus = orderResult.status;
    let captureResult = orderResult;

    
    if (orderStatus === 'APPROVED') {
      try {
        const captureRequest = new paypal.orders.OrdersCaptureRequest(orderId);
        captureRequest.requestBody({});
        captureResult = await client().execute(captureRequest);
      } catch (error) {
        console.error('Error capturing order:', error);
        // If capture fails, try to get details from the order itself
        // Sometimes the order is already processed
        captureResult = orderDetails.result;
      }
    }

    // Payment information
    const purchaseUnit = captureResult.purchase_units?.[0];
    const captureInfo = purchaseUnit?.payments?.captures?.[0];
    const payerInfo = captureResult.payer || orderResult.payer;

    
    let paymentId, paymentStatus, paymentAmount, paymentCurrency;

    if (captureInfo) {
      paymentId = captureInfo.id;
      paymentStatus = captureResult.status || captureInfo.status;
      paymentAmount = captureInfo.amount?.value;
      paymentCurrency = captureInfo.amount?.currency_code;
    } else {
      
      paymentId = orderId;
      paymentStatus = orderStatus;
      paymentAmount = purchaseUnit?.amount?.value || amount;
      paymentCurrency = purchaseUnit?.amount?.currency_code || currency;
    }

    const paymentData = {
      orderId: orderId,
      paymentId: paymentId || orderId,
      status: paymentStatus || 'COMPLETED',
      amount: paymentAmount || amount || '0',
      currency: paymentCurrency || currency || 'EUR',
      name: name || 'Anonymous',
      payerEmail: payerInfo?.email_address || 'N/A',
      payerName: payerInfo?.name ? 
        `${payerInfo.name.given_name || ''} ${payerInfo.name.surname || ''}`.trim() : 'N/A'
    };

    // Save payment to JSON file
    savePayment(paymentData);

    res.json({
      success: true,
      payment: paymentData
    });
  } catch (error) {
    console.error('Error capturing order:', error);
    res.status(500).json({ 
      success: false,
      error: 'Failed to capture payment', 
      details: error.message 
    });
  }
});

// Get payment history
app.get('/api/payments', (req, res) => {
  try {
    const payments = JSON.parse(fs.readFileSync(PAYMENTS_FILE, 'utf8'));
    res.json(payments);
  } catch (error) {
    console.error('Error reading payments:', error);
    res.status(500).json({ error: 'Failed to read payments' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log('Make sure to set up your .env file with PayPal credentials!');
});

