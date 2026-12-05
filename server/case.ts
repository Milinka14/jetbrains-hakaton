import type { ClueId, District, Tool, ToolResult } from '../shared/types.ts';

export interface Room {
  district: District; file: string; name: string; code: string[];
  calls: string[]; // Go to Declaration leads here; Find Usages is the reverse
  search?: { word: string; rooms: string[] }; // text links that are not calls
  debug?: Omit<ToolResult, 'tool' | 'doors'>;
}

export const caseTitle = 'Every order at ByteBazaar is 90% off';

export const rooms: Record<string, Room> = {
  cartView: {
    district: 'WebStorm', file: 'CartView.ts', name: 'renderTotal()',
    code: ['function renderTotal(cart: Cart) {', '  const total =', '    api.checkout(cart.id)', '  label.textContent = `€${total}`', '}'],
    calls: ['checkout'],
    debug: { title: 'Live values', lines: ['cart.subtotal = 120, but the label shows €12.'], values: { 2: '12.0', 3: '"€12"' }, canPin: 'symptom' },
  },
  checkout: {
    district: 'IntelliJ IDEA', file: 'CheckoutController.kt', name: 'total()',
    code: ['fun total(cartId: Id): Double {', '  val cart = carts.find(cartId)', '  val promo = promotions.active()', '  return applyDiscount(', '    cart.sum, promo.discount)', '}'],
    calls: ['discount', 'promoRepo'],
    debug: { title: 'Live values', lines: ['The inputs look right. The answer does not.'], values: { 1: 'sum = 120.0', 2: 'discount = 0.1', 3: '12.0' } },
  },
  discount: {
    district: 'IntelliJ IDEA', file: 'PriceService.kt', name: 'applyDiscount()',
    code: ['fun applyDiscount(', '  price: Double,', '  rate: Double', '): Double {', '  return price * rate', '}'],
    calls: [],
    debug: { title: 'Real values, right in the editor', lines: ['120.0 × 0.1 returns 12.0.', 'For 10% off, a €120 cart should cost 108.0.'], values: { 1: '120.0', 2: '0.1', 4: '12.0' }, canPin: 'line' },
  },
  promoRepo: {
    district: 'IntelliJ IDEA', file: 'PromotionRepository.kt', name: 'active()',
    code: ['fun active(): Promotion =', '  db.query("SELECT * FROM promotions")', '    .first { it.isActive }'],
    calls: [],
    search: { word: 'promotions', rooms: ['promoTable', 'promoLoader'] },
  },
  promoTable: {
    district: 'DataGrip', file: 'shop.public', name: 'promotions',
    code: ['SELECT name, discount, active', 'FROM promotions;'],
    calls: [],
    search: { word: 'promotions', rooms: ['promoRepo', 'promoLoader'] },
    debug: { title: 'Query result', lines: ['WINTER10 | 0.1 | true', 'discount = 0.1 means 10% off.'], canPin: 'source' },
  },
  promoLoader: {
    district: 'PyCharm', file: 'promo_loader.py', name: 'load_promos()',
    code: ['def load_promos(rows):', '    for row in rows:', '        rate = parse_rate(row.discount)', '        db.insert("promotions", row.name, rate)'],
    calls: ['promoParser'],
    search: { word: 'promotions', rooms: ['promoTable', 'promoRepo'] },
    debug: { title: 'Dead end', lines: ['0.1 comes in and 0.1 goes out. Nothing is wrong here.'], values: { 2: '0.1', 3: '0.1' } },
  },
  cartPage: {
    district: 'WebStorm', file: 'CartPage.ts', name: 'showCart()',
    code: ['function showCart(cart: Cart) {', '  list.render(cart.items)', '  renderTotal(cart)', '}'],
    calls: ['cartView'],
  },
  invoiceJob: {
    district: 'IntelliJ IDEA', file: 'InvoiceJob.kt', name: 'run()',
    code: ['fun run() = orders.today().forEach {', '  val due = applyDiscount(it.sum, it.rate)', '  invoices.send(it, due)', '}'],
    calls: ['discount'],
    search: { word: 'orders', rooms: ['ordersTable'] },
    debug: { title: 'Live values', lines: ['Invoices are wrong too. They use the same function.'], values: { 1: 'due = 12.0' } },
  },
  ordersTable: {
    district: 'DataGrip', file: 'shop.public', name: 'orders',
    code: ['SELECT sum, charged', 'FROM orders;'],
    calls: [],
    search: { word: 'orders', rooms: ['invoiceJob'] },
    debug: { title: 'Query result', lines: ['sum 120.0 | charged 12.0', 'Money is being lost. Which code calculates it?'] },
  },
  promoParser: {
    district: 'PyCharm', file: 'rates.py', name: 'parse_rate()',
    code: ['def parse_rate(text):', '    percent = int(text.rstrip("%"))', '    return percent / 100'],
    calls: [],
    debug: { title: 'Dead end', lines: ['"10%" becomes 0.1. That is correct.'], values: { 1: '10', 2: '0.1' } },
  },
};

export const entrances: Record<District, string> = {
  'IntelliJ IDEA': 'checkout', WebStorm: 'cartPage', PyCharm: 'promoLoader', DataGrip: 'ordersTable',
};

export const clues: Record<ClueId, { label: string; text: string; room: string; hint: string }> = {
  symptom: { label: 'Symptom', text: 'Checkout shows €12 for a €120 cart', room: 'cartView', hint: 'Find what the web page shows: renderTotal() in WebStorm.' },
  source: { label: 'Value source', text: 'promotions.discount = 0.1, so 10% off', room: 'promoTable', hint: 'Find the discount stored in the database: the promotions table.' },
  line: { label: 'Guilty line', text: 'price * rate returns 12.0', room: 'discount', hint: 'Find the line that calculates the price: applyDiscount().' },
};

export const fixRoom = 'discount';
export const correctFix = 'subtract';
export const fixes = [
  { id: 'data', title: 'Change the data instead', code: 'UPDATE promotions SET discount = 0.9' },
  { id: 'subtract', title: 'Subtract the discount', code: 'return price * (1 - rate)' },
  { id: 'divide', title: 'Divide by the rate', code: 'return price / rate' },
];
