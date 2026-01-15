import { useState } from 'react';
import { apiRequest } from '@/lib/queryClient';

declare global {
  interface Window {
    Razorpay: any;
  }
}

interface PaymentOptions {
  amount: number;
  currency: string;
  name: string;
  description: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  onSuccess: (response: RazorpayResponse) => void;
  onFailure: (error: any) => void;
}

interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

/**
 * Load Razorpay checkout.js script dynamically
 */
const loadRazorpayScript = (): Promise<boolean> => {
  return new Promise((resolve) => {
    // Check if already loaded
    if (window.Razorpay) {
      console.log('✅ Razorpay SDK already loaded');
      resolve(true);
      return;
    }

    console.log('📦 Loading Razorpay SDK...');
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    
    script.onload = () => {
      console.log('✅ Razorpay SDK loaded successfully');
      resolve(true);
    };
    
    script.onerror = () => {
      console.error('❌ Failed to load Razorpay SDK');
      resolve(false);
    };
    
    document.body.appendChild(script);
  });
};

export function useRazorpayPayment() {
  const [isLoading, setIsLoading] = useState(false);

  const initiatePayment = async (options: PaymentOptions) => {
    try {
      setIsLoading(true);
      console.log('🚀 Initiating Razorpay payment...');

      // Step 1: Load Razorpay script
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error('Failed to load Razorpay SDK');
      }

      // Step 2: Create order on backend
      console.log('📦 Creating Razorpay order on backend...');
      const orderResponse = await apiRequest('POST', '/api/payments/create-order', {
        amount: options.amount,
        currency: options.currency,
      });

      const orderData = await orderResponse.json();
      
      if (!orderData.success) {
        throw new Error(orderData.message || 'Failed to create order');
      }

      console.log('✅ Order created:', orderData.order.id);

      // Step 3: Get Razorpay key from environment
      const razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID;
      if (!razorpayKey) {
        throw new Error('Razorpay key not configured');
      }

      // Step 4: Configure Razorpay checkout options
      const razorpayOptions = {
        key: razorpayKey,
        amount: orderData.order.amount, // Amount in paise
        currency: orderData.order.currency,
        name: options.name,
        description: options.description,
        order_id: orderData.order.id,
        prefill: {
          name: options.customerName,
          email: options.customerEmail,
          contact: options.customerPhone,
        },
        theme: {
          color: '#9333ea', // Purple theme
        },
        handler: function (response: RazorpayResponse) {
          console.log('✅ Payment successful:', response.razorpay_payment_id);
          setIsLoading(false);
          options.onSuccess(response);
        },
        modal: {
          ondismiss: function () {
            console.log('⚠️ Payment modal closed by user');
            setIsLoading(false);
            options.onFailure(new Error('Payment cancelled by user'));
          },
          escape: true,
          backdropclose: false,
        },
      };

      // Step 5: Open Razorpay checkout
      console.log('🎬 Opening Razorpay checkout modal...');
      console.log('🔑 Razorpay config:', {
        key: razorpayKey,
        order_id: orderData.order.id,
        amount: orderData.order.amount,
        currency: orderData.order.currency,
        name: options.name,
      });
      const razorpay = new window.Razorpay(razorpayOptions);
      
      razorpay.on('payment.failed', function (response: any) {
        console.error('❌ Payment failed:', response.error);
        setIsLoading(false);
        options.onFailure(response.error);
      });

      razorpay.open();
      
      // Force modal visibility with high z-index
      setTimeout(() => {
        const razorpayContainer = document.querySelector('.razorpay-container') as HTMLElement;
        const razorpayBackdrop = document.querySelector('.razorpay-backdrop') as HTMLElement;
        const razorpayFrame = document.querySelector('.razorpay-checkout-frame') as HTMLElement;
        
        console.log('🔍 Checking Razorpay elements...');
        console.log('Container:', !!razorpayContainer);
        console.log('Backdrop:', !!razorpayBackdrop);
        console.log('Frame:', !!razorpayFrame);
        
        if (razorpayFrame) {
          const iframe = razorpayFrame as HTMLIFrameElement;
          console.log('📍 Iframe src:', iframe.src);
          console.log('📍 Iframe display:', window.getComputedStyle(iframe).display);
          console.log('📍 Iframe visibility:', window.getComputedStyle(iframe).visibility);
          console.log('📍 Iframe width:', iframe.offsetWidth, 'height:', iframe.offsetHeight);
        }
        
        if (razorpayContainer) {
          console.log('🔧 Forcing modal visibility...');
          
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
        } else {
          console.error('❌ Razorpay container not found in DOM!');
        }
      }, 100);
      
    } catch (error: any) {
      console.error('❌ Error in initiatePayment:', error);
      setIsLoading(false);
      options.onFailure(error);
    }
  };

  return {
    initiatePayment,
    isLoading,
  };
}
