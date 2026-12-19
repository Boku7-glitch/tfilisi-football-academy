// How each payment method is shown on bills and receipts.
const LABELS: Record<string, string> = {
  visa: 'Visa',
  mastercard: 'Mastercard',
  amex: 'American Express',
  card: 'ბარათი',
  apple_pay: 'Apple Pay',
  google_pay: 'Google Pay',
  bog_p2p: 'BOG ინტერნეტ ბანკი',
  bog_loyalty: 'BOG ქულები',
  bnpl: 'განაწილებით გადახდა',
  bog_loan: 'განვადება',
  gift_card: 'სასაჩუქრე ბარათი',
  cash: 'ნაღდი / ადგილზე',
};

export function paymentMethodLabel(method: string): string {
  return LABELS[method] ?? method.replace(/_/g, ' ');
}
