// node tests/calculator-core.test.js  (exits 1 on the first failure)
const assert = require('node:assert/strict');
const C = require('../calculator-core.js');
let n = 0;
function near(a, b, tol, msg) { n++; assert.ok(Math.abs(a - b) <= tol, `${msg}: got ${a}, expected ${b} (+-${tol})`); }
function eq(a, b, msg) { n++; assert.equal(a, b, msg); }

// purchase tax, the published 2026 examples: 2,000,000 ILS only home = 744, additional home = 160,000
near(C.purchaseTax(2000000, 'single'), 744, 1, 'only-home tax on 2M');
near(C.purchaseTax(2000000, 'additional'), 160000, 1, 'additional-home tax on 2M');
near(C.purchaseTax(1978745, 'single'), 0, 0.01, 'only-home tax at the exempt ceiling');
near(C.purchaseTax(3000000, 'oleh'), 1021255 * 0.005, 0.01, 'new-immigrant tax on 3M');
near(C.purchaseTax(7000000, 'additional'), 6055070 * 0.08 + 944930 * 0.10, 0.01, 'additional-home tax across the 10% bracket');

// which schedule
eq(C.taxSchedule('abroad', 'none'), 'additional', 'living abroad pays the additional-home rate');
eq(C.taxSchedule('oleh', 'none'), 'oleh', 'new immigrant, only home');
eq(C.taxSchedule('oleh', 'keep'), 'additional', 'new immigrant keeping a home');
eq(C.taxSchedule('il', 'sell'), 'single', 'replacement home');

// repayment math: 1,000,000 ILS, 5%, 30 years = 5,368.22 a month
near(C.payment(1000000, 30), 5368.22, 0.01, 'monthly payment');
near(C.loanFromPayment(5368.22, 30), 1000000, 1, 'loan from payment');
eq(C.termYears(40), 30, 'term capped at 30 years');
eq(C.termYears(65), 15, 'term ends at 80');
eq(C.termYears(85), 0, 'no term past 80');

// savings-limited: living abroad, 1,000,000 ILS savings, high income, new build
// P x (1 + 8% tax + 1.18% lawyer) = 1,000,000 + 50% P  ->  P = 1,000,000 / 0.5918
let r = C.estimate({ status: 'abroad', own: 'none', age: 40, income: 100000, otherLoans: 0, equity: 1000000, existing: false });
near(r.price, 1000000 / 0.5918, 2, 'savings-limited price');
eq(r.limit, 'savings', 'savings is the limit');
near(r.loan, r.price * 0.5, 2, 'loan is 50% of the price');

// income-limited: lives in Israel, only home, 2,000,000 savings, 10,000 a month -> 3,500 repayment room
r = C.estimate({ status: 'il', own: 'none', age: 40, income: 10000, otherLoans: 0, equity: 2000000, existing: false });
const incomeLoan = C.loanFromPayment(3500, 30);
near(r.loan, incomeLoan, 2, 'loan is what the income allows');
near(r.price, (2000000 + incomeLoan - 12890.325 + 0.05 * 2347040) / 1.0618, 5, 'income-limited price');
eq(r.limit, 'income', 'income is the limit');
near(r.monthly, 3500, 0.5, 'monthly repayment uses the full room');

// existing loans reduce the room; an agent fee applies only to an existing home
const a = C.estimate({ status: 'il', own: 'none', age: 40, income: 10000, otherLoans: 1500, equity: 2000000, existing: false });
near(a.monthlyRoom, 2000, 0.01, 'other loans reduce the repayment room');
const b = C.estimate({ status: 'il', own: 'none', age: 40, income: 10000, otherLoans: 0, equity: 2000000, existing: true });
assert.ok(b.price < r.price && b.agent > 0, 'agent fee lowers the price for an existing home'); n++;

// too old for a loan: savings only
r = C.estimate({ status: 'il', own: 'none', age: 82, income: 20000, otherLoans: 0, equity: 1500000, existing: false });
eq(r.loan, 0, 'no loan past 80');
assert.ok(r.price > 1400000 && r.price < 1500000, 'buys with savings only, minus costs'); n++;

// invariant on many random inputs: the estimate is affordable, and 1% more is not
const st = ['il', 'oleh', 'abroad'], ow = ['none', 'sell', 'keep'];
for (let i = 0; i < 2000; i++) {
  const inp = { status: st[i % 3], own: ow[(i >> 2) % 3], age: 25 + (i * 7) % 60, income: 3000 + (i * 977) % 60000,
    otherLoans: (i * 131) % 4000, equity: 50000 + (i * 7919) % 3000000, existing: i % 2 === 0 };
  const e = C.estimate(inp);
  const sched = C.taxSchedule(inp.status, inp.own);
  const need = p => p + C.purchaseTax(p, sched) + C.otherCosts(p, inp.existing).total;
  const ltv = C.CONFIG.ltv[inp.status][inp.own];
  assert.ok(inp.equity + e.loan >= need(e.price) - 1, `affordable #${i}`);
  const p2 = e.price * 1.01 + 1;
  assert.ok(inp.equity + Math.min(ltv * p2, e.incomeLoan) < need(p2), `1% more is out of reach #${i}`);
  assert.ok(e.loan <= ltv * e.price + 1 && e.loan <= e.incomeLoan + 1, `loan within both limits #${i}`);
  n += 3;
}
console.log(`calculator-core: ${n} checks passed`);
