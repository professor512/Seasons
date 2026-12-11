declare module 'react-native-razorpay' {
  export type RazorpaySuccess = {
    razorpay_payment_id: string;
    razorpay_order_id?: string;
    razorpay_signature?: string;
  };
  const RazorpayCheckout: {
    open(options: {
      key: string;
      amount: number | string;
      currency?: string;
      order_id?: string;
      name?: string;
      description?: string;
      image?: string;
      prefill?: { name?: string; email?: string; contact?: string };
      theme?: { color?: string };
      [key: string]: unknown;
    }): Promise<RazorpaySuccess>;
  };
  export default RazorpayCheckout;
}
