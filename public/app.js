document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('donationForm');
    const donateBtn = document.getElementById('donateBtn');
    const btnText = document.getElementById('btnText');
    const btnLoader = document.getElementById('btnLoader');
    const errorMessage = document.getElementById('errorMessage');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const name = document.getElementById('name').value.trim();
        const amount = parseFloat(document.getElementById('amount').value);
        const currency = document.getElementById('currency').value;

        // Validation
        if (!amount || isNaN(amount) || amount <= 0) {
            showError('Please enter a valid donation amount.');
            return;
        }

        if (amount < 0.01) {
            showError('Minimum donation amount is 0.01.');
            return;
        }

        // Hide error message
        hideError();

        // Disable button and show loading
        setLoading(true);

        try {
            // Create PayPal order
            const response = await fetch('/api/create-order', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    name: name || null,
                    amount: amount.toFixed(2),
                    currency: currency
                })
            });

            const data = await response.json();

            if (!response.ok) {
                // Show more detailed error message if available
                const errorMsg = data.error || data.details || 'Failed to create order';
                throw new Error(errorMsg);
            }

            if (!data.orderId) {
                throw new Error('Order ID not received');
            }

            // Store donation details in sessionStorage
            sessionStorage.setItem('orderId', data.orderId);
            sessionStorage.setItem('donorName', name || '');
            sessionStorage.setItem('donationAmount', amount.toFixed(2));
            sessionStorage.setItem('donationCurrency', currency);

            // Redirect to PayPal approval URL
            if (data.approvalUrl) {
                window.location.href = data.approvalUrl;
            } else {
                throw new Error('PayPal approval URL not received');
            }

        } catch (error) {
            console.error('Error:', error);
            showError(error.message || 'An error occurred. Please try again.');
            setLoading(false);
        }
    });

    function setLoading(loading) {
        if (loading) {
            donateBtn.disabled = true;
            btnText.style.display = 'none';
            btnLoader.style.display = 'block';
        } else {
            donateBtn.disabled = false;
            btnText.style.display = 'block';
            btnLoader.style.display = 'none';
        }
    }

    function showError(message) {
        errorMessage.textContent = message;
        errorMessage.style.display = 'block';
    }

    function hideError() {
        errorMessage.style.display = 'none';
    }
});
