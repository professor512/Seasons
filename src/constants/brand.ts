/**
 * Store branding in one place. To rebrand:
 * 1. Change these values.
 * 2. Replace the images in assets/images (icon.png, splash-icon.png and the
 *    android-icon-*.png files), and set expo.name plus the splash
 *    backgroundColor in app.json to match.
 * 3. Rebuild with `npx expo run:android`, since icons and splash screens are native.
 */
export const Brand = {
  name: 'Seasons',
  /** Main accent colour: buttons, links, the Razorpay sheet. */
  primary: '#C2410C',
  /** Lighter accent for dark mode. */
  primaryDark: '#FB923C',
  /** Shown on the Razorpay payment sheet. */
  paymentDescription: 'Seasonal goods order',
  /** Printed as the sender ("From") on packing slips. Leave empty to skip it. */
  returnAddress: '',
} as const;
