interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id?: string;
  handler: (response: any) => void;
  prefill: {
    name: string;
    email: string;
    contact: string;
  };
  theme: {
    color: string;
  };
  modal: {
    ondismiss: () => void;
  };
}

export const initiateRazorpayPayment = ({
  amount,
  currency = 'INR',
  customerName,
  customerEmail,
  customerPhone,
  description,
  onSuccess,
  onFailure,
  onDismiss,
}: {
  amount: number;
  currency?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  description: string;
  onSuccess: (paymentId: string, orderId?: string, signature?: string) => void;
  onFailure: (error: any) => void;
  onDismiss?: () => void;
}) => {
  console.log('🚀 initiateRazorpayPayment called with:', { amount, currency, customerName });
  
  const razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID;

  console.log('🔑 Razorpay Key:', razorpayKey ? 'Found' : 'NOT FOUND');

  if (!razorpayKey) {
    console.error('❌ Razorpay key not found in environment variables');
    onFailure({ message: 'Payment gateway not configured' });
    return;
  }

  // Check if Razorpay is loaded
  console.log('🔍 Checking if Razorpay is loaded...', typeof window.Razorpay);
  
  if (typeof window.Razorpay === 'undefined') {
    console.error('❌ Razorpay SDK not loaded on window');
    onFailure({ message: 'Payment gateway not available. Please refresh the page.' });
    return;
  }

  console.log('✅ Razorpay SDK is available');

  const options: RazorpayOptions = {
    key: razorpayKey,
    amount: Math.round(amount * 100), // Convert to paise (smallest currency unit)
    currency: currency,
    name: 'Zervos',
    description: description,
    handler: function (response: any) {
      console.log('✅ Payment successful:', response);
      onSuccess(
        response.razorpay_payment_id,
        response.razorpay_order_id,
        response.razorpay_signature
      );
    },
    prefill: {
      name: customerName,
      email: customerEmail,
      contact: customerPhone,
    },
    theme: {
      color: '#9333ea', // Purple theme matching the app
    },
    modal: {
      ondismiss: function () {
        console.log('Payment dismissed by user');
        if (onDismiss) {
          onDismiss();
        } else {
          onFailure({ message: 'Payment cancelled by user' });
        }
      },
    },
  };

  try {
    console.log('📦 Creating Razorpay instance with options:', {
      key: razorpayKey,
      amount: Math.round(amount * 100),
      currency,
      name: 'Zervos',
      description
    });
    
    const rzp = new window.Razorpay(options);
    
    console.log('✅ Razorpay instance created successfully');
    
    rzp.on('payment.failed', function (response: any) {
      console.error('❌ Payment failed:', response.error);
      onFailure(response.error);
    });

    console.log('🎬 Opening Razorpay checkout...');
    rzp.open();
    console.log('✅ Razorpay checkout opened');
    
    // Force modal visibility with proper z-index
    setTimeout(() => {
      const razorpayContainer = document.querySelector('.razorpay-container') as HTMLElement;
      const razorpayBackdrop = document.querySelector('.razorpay-backdrop') as HTMLElement;
      const razorpayFrame = document.querySelector('.razorpay-checkout-frame') as HTMLElement;
      
      if (razorpayContainer) {
        console.log('🔧 Forcing modal visibility...');
        
        // Force high z-index and visibility
        razorpayContainer.style.zIndex = '999999';
        razorpayContainer.style.position = 'fixed';
        razorpayContainer.style.display = 'block';
        razorpayContainer.style.visibility = 'visible';
        razorpayContainer.style.opacity = '1';
        
        if (razorpayBackdrop) {
          razorpayBackdrop.style.zIndex = '999998';
          razorpayBackdrop.style.display = 'block';
          razorpayBackdrop.style.visibility = 'visible';
          razorpayBackdrop.style.opacity = '1';
        }
        
        if (razorpayFrame) {
          razorpayFrame.style.zIndex = '999999';
          razorpayFrame.style.display = 'block';
          razorpayFrame.style.visibility = 'visible';
        }
        
        console.log('✅ Modal visibility forced!');
      }
    }, 100);
  } catch (error) {
    console.error('❌ Error opening Razorpay:', error);
    onFailure(error);
  }
};
