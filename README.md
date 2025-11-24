# PayPal Donation Payment Application

A web application for processing donation payments using PayPal Sandbox.

## Features

- Donation form with optional name and amount
- Multiple currency support (EUR, USD, GBP)
- PayPal Sandbox integration
- Payment confirmation with transaction details
- Payment storage in JSON file

## Prerequisites

- Node.js (v14+)
- PayPal Developer Account

## Quick Setup

### 1. Get PayPal Credentials

1. Go to [PayPal Developer Dashboard](https://developer.paypal.com/)
2. Navigate to **My Apps & Credentials**
3. Click **Create App**
4. Set App Name and ensure **Sandbox** is selected
5. Copy **Client ID** and **Secret** (click "Show" to reveal Secret)

### 2. Create Sandbox Test Account

1. Go to **Sandbox** → **Accounts**
2. Click **Create Account**
3. Select **Personal** account type
4. Save the email and password for testing

### 3. Configure Application

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env` file:
   ```bash
   cp env.example .env
   ```

3. Edit `.env` with your credentials:
   ```
   PAYPAL_CLIENT_ID=your_client_id_here
   PAYPAL_CLIENT_SECRET=your_client_secret_here
   PAYPAL_MODE=sandbox
   PORT=3000
   ```

### 4. Run

```bash
npm start
```

Open `http://localhost:3000` in your browser.

## Usage

1. Fill in the donation form (name is optional)
2. Click "Proceed to PayPal"
3. Log in with your **Personal** Sandbox account (not Business)
4. Approve the payment
5. View payment details on the success page

## Project Structure

```
paypal-payment/
├── public/          # Frontend files
├── server.js        # Express server
├── payments.json    # Payment storage (auto-created)
└── .env            # Your credentials (create this)
```

## Troubleshooting

- **"Client Authentication failed"**: Check your `.env` file credentials
- **"Go to seller account" error**: Use Personal account, not Business account
- **Payment details not showing**: Check server console for errors

## Technologies

- Node.js, Express
- PayPal Checkout Server SDK
- HTML/CSS/JavaScript


