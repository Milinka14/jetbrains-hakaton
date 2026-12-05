import type { ClueId, District, Tool, ToolResult } from '../shared/types.ts';

export interface Room {
  district: District; file: string; name: string; code: string[];
  calls: string[]; // what the code refers to (functions and tables); Find Usages is the reverse
  debug?: Omit<ToolResult, 'tool' | 'doors'>;
}

export const caseTitle = 'Every order at ByteBazaar is 90% off';

export const rooms: Record<string, Room> = {
  cartView: {
    district: 'WebStorm', file: 'CartView.ts', name: 'renderTotal()',
    code: ['function renderTotal(cart: Cart) {', '  const total =', '    api.total(cart.id)', '  label.textContent =', '    formatPrice(total)', '}'],
    calls: ['checkout', 'format'],
    debug: { title: 'Live values', lines: ['The cart holds €120 of goods. Compare that with what the customer sees.'], values: { 2: '12.0', 4: '"€12"' } },
  },
  checkout: {
    district: 'IntelliJ IDEA', file: 'CheckoutController.kt', name: 'total()',
    code: ['fun total(cartId: Id): Double {', '  log("checkout")', '  val cart = carts.find(cartId)', '  val promo = active()', '  val net = applyDiscount(', '    cart.sum, promo.discount)', '  return addTax(net)', '}'],
    calls: ['discount', 'promoRepo', 'tax', 'audit'],
    debug: { title: 'Live values', lines: ['The inputs look right. The answer does not.'], values: { 2: 'sum = 120.0', 3: 'discount = 0.1', 4: '12.0' } },
  },
  discount: {
    district: 'IntelliJ IDEA', file: 'PriceService.kt', name: 'applyDiscount()',
    code: ['fun applyDiscount(', '  price: Double,', '  rate: Double', '): Double {', '  return price * rate', '}'],
    calls: [],
    debug: { title: 'Real values, right in the editor', lines: ['The promotion is 10% off a €120 cart. Check the maths.'], values: { 1: '120.0', 2: '0.1', 4: '12.0' } },
  },
  promoRepo: {
    district: 'IntelliJ IDEA', file: 'PromotionRepository.kt', name: 'active()',
    code: ['fun active(): Promotion =', '  cached("promo") ?:', '  db.query("SELECT * FROM promotions")', '    .first { it.isActive }'],
    calls: ['promoTable', 'cache'],
  },
  promoTable: {
    district: 'DataGrip', file: 'shop.public', name: 'promotions',
    code: ['name     | discount | active', 'SUMMER25 | 0.25     | false', 'WINTER10 | 0.1      | true', 'STUDENT  | 0.5      | false'],
    calls: [],
    debug: { title: 'Query result', lines: ['Which promotion is live, and what is it worth?'] },
  },
  cartPage: {
    district: 'WebStorm', file: 'CartPage.ts', name: 'showCart()',
    code: ['function showCart(cart: Cart) {', '  list.render(cart.items)', '  renderTotal(cart)', '}'],
    calls: ['cartView'],
  },
  invoiceJob: {
    district: 'IntelliJ IDEA', file: 'InvoiceJob.kt', name: 'run()',
    code: ['fun run() = db.query("orders").forEach {', '  val due = applyDiscount(it.sum, it.rate)', '  send(it, due)', '}'],
    calls: ['discount', 'ordersTable', 'mailer'],
    debug: { title: 'Live values', lines: ['Invoices are wrong too. They use the same function.'], values: { 1: 'due = 12.0' } },
  },
  ordersTable: {
    district: 'DataGrip', file: 'shop.public', name: 'orders',
    code: ['SELECT sum, charged', 'FROM orders;'],
    calls: [],
    debug: { title: 'Query result', lines: ['sum 120.0 | charged 12.0', 'Money is being lost. Which code calculates it?'] },
  },
  tax: {
    district: 'IntelliJ IDEA', file: 'TaxService.kt', name: 'addTax()',
    code: ['fun addTax(net: Double): Double {', '  val rate = rateFor("BA")', '  return net * (1 + rate)', '}'],
    calls: ['taxRates'],
    debug: { title: 'Live values', lines: ['Tax is 0 for this order, so 12.0 stays 12.0.'], values: { 1: '0.0', 2: '12.0' } },
  },
  taxRates: {
    district: 'IntelliJ IDEA', file: 'TaxRates.kt', name: 'rateFor()',
    code: ['fun rateFor(country: String) =', '  if (isExempt(country)) 0.0', '  else 0.17'],
    calls: [],
    debug: { title: 'Live values', lines: ['This order is tax exempt. 0.0 is right.'], values: { 1: '0.0' } },
  },
  audit: {
    district: 'IntelliJ IDEA', file: 'AuditLog.kt', name: 'log()',
    code: ['fun log(event: String) {', '  file.appendText("$event\\n")', '}'],
    calls: [],
    debug: { title: 'Live values', lines: ['It only writes a line to a file.'], values: { 1: '"checkout"' } },
  },
  cache: {
    district: 'IntelliJ IDEA', file: 'PromoCache.kt', name: 'cached()',
    code: ['fun cached(key: String): Promotion? =', '  store[key]', '    ?.takeIf { !it.expired }'],
    calls: [],
    debug: { title: 'Live values', lines: ['The cache is empty, so the database is asked.'], values: { 1: 'null' } },
  },
  legacy: {
    district: 'IntelliJ IDEA', file: 'LegacyPricing.kt', name: 'oldDiscount()',
    code: ['fun oldDiscount(', '  price: Double,', '  discount: Double', ') = price - price * discount'],
    calls: [],
    debug: { title: 'Live values', lines: ['Nothing stops here while the app runs.'], values: {  } },
  },
  mailer: {
    district: 'IntelliJ IDEA', file: 'Mailer.kt', name: 'send()',
    code: ['fun send(order: Order, due: Double) =', '  smtp.mail(order.email,', '    "Please pay €$due")'],
    calls: [],
    debug: { title: 'Live values', lines: ['It sends whatever amount it is given.'], values: { 2: '12.0' } },
  },
  format: {
    district: 'WebStorm', file: 'format.ts', name: 'formatPrice()',
    code: ['function formatPrice(value: number) {', '  const text = value.toFixed(0)', '  return `€${text}`', '}'],
    calls: [],
    debug: { title: 'Live values', lines: ['12 comes in and "€12" goes out.'], values: { 1: '"12"', 2: '"€12"' } },
  },
};

export const entrances: Record<District, string> = {
  'IntelliJ IDEA': 'checkout', WebStorm: 'cartPage', DataGrip: 'ordersTable',
};

/** Listed in the order a team has to prove them. `line` is the evidence to tap (0-based). */
export const clues: Record<ClueId, { label: string; text: string; room: string; line: number; hint: string }> = {
  symptom: { label: 'Symptom', text: 'Checkout shows €12 for a €120 cart', room: 'cartView', line: 4, hint: 'What does the customer see? Find renderTotal() in WebStorm.' },
  source: { label: 'Value source', text: 'WINTER10 is live: 0.1, so 10% off', room: 'promoTable', line: 2, hint: 'Is the discount in the database right? Find the promotions table.' },
  line: { label: 'Guilty line', text: 'price * rate returns 12.0', room: 'discount', line: 4, hint: 'Which line does the maths? Find applyDiscount().' },
};

export const searchWords = ['discount', 'total', 'orders'];

export const fixRoom = 'discount';
export const correctFix = 'subtract';
export const fixes = [
  { id: 'data', title: 'Change the data instead', code: 'UPDATE promotions SET discount = 0.9' },
  { id: 'subtract', title: 'Subtract the discount', code: 'return price * (1 - rate)' },
  { id: 'divide', title: 'Divide by the rate', code: 'return price / rate' },
];
