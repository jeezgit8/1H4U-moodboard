/* IH4U purchase-capacity calculator: the math, with every assumption in CONFIG (first draft, 23-Nov-2026).
   Sources: Malki's book (financing % by status, lawyer and agent fees), Bank of Israel directive 329
   (repayment cap, 30-year term), Israel Tax Authority 2026 purchase-tax brackets (frozen to 15-Jan-2028).
   Every value marked DRAFT is a guess for Malki and Joanne to confirm. Works in the browser and in node. */
(function (root) {
  'use strict';

  var CONFIG = {
    draft: false,          // approved by Malki on the 30-Nov call ("it follows the Bank of Israel rules exactly"); live 4-Dec
    rate: 0.05,            // DRAFT: average mortgage rate per year
    ptiCap: 0.35,          // DRAFT: share of net income for all loan repayments (Bank of Israel max 50%, high risk above 40%)
    maxTermYears: 30,      // Bank of Israel maximum
    endAge: 80,            // DRAFT: the loan must be repaid by this age
    vat: 0.18,             // Israeli VAT since Jan-2025
    lawyerPct: 0.01,       // Malki's book: 0.5% to 1.5% of the price, plus VAT
    agentPct: 0.02,        // Malki's book: 1% to 2% plus VAT, only when buying an existing home through an agent
    eurIls: 3.67,          // fallback EUR to ILS (ECB 20-Nov-2026); the page fetches the live rate
    eurIlsDate: '2026-11-20',
    // financing share of the price, by situation and existing home (Malki's book p.24-26)
    ltv: {
      il:     { none: 0.75, sell: 0.70, keep: 0.50 },
      oleh:   { none: 0.75, sell: 0.70, keep: 0.50 },
      abroad: { none: 0.50, sell: 0.50, keep: 0.50 }
    },
    // purchase tax brackets in ILS: [upper limit, rate]
    tax: {
      single:     [[1978745, 0], [2347040, 0.035], [6055070, 0.05], [20183565, 0.08], [Infinity, 0.10]],
      additional: [[6055070, 0.08], [Infinity, 0.10]],
      oleh:       [[1978745, 0], [6055070, 0.005], [20183565, 0.08], [Infinity, 0.10]]
    }
  };

  // which purchase-tax schedule applies
  function taxSchedule(status, own) {
    if (status === 'abroad' || own === 'keep') return 'additional';
    if (status === 'oleh' && own === 'none') return 'oleh';
    return 'single'; // living in Israel, or selling the current home (replacement home)
  }

  function purchaseTax(price, schedule, cfg) {
    var brackets = (cfg || CONFIG).tax[schedule], tax = 0, low = 0, i, high;
    for (i = 0; i < brackets.length && price > low; i++) {
      high = brackets[i][0];
      tax += (Math.min(price, high) - low) * brackets[i][1];
      low = high;
    }
    return tax;
  }

  function otherCosts(price, existing, cfg) {
    var c = cfg || CONFIG;
    var lawyer = price * c.lawyerPct * (1 + c.vat);
    var agent = existing ? price * c.agentPct * (1 + c.vat) : 0;
    return { lawyer: lawyer, agent: agent, total: lawyer + agent };
  }

  function termYears(age, cfg) {
    var c = cfg || CONFIG;
    return Math.max(0, Math.min(c.maxTermYears, c.endAge - age));
  }

  // monthly repayment of a loan
  function payment(loan, years, cfg) {
    var r = (cfg || CONFIG).rate / 12, n = years * 12;
    if (loan <= 0 || n <= 0) return 0;
    if (r === 0) return loan / n;
    return loan * r / (1 - Math.pow(1 + r, -n));
  }

  // the largest loan a monthly repayment supports
  function loanFromPayment(pay, years, cfg) {
    var r = (cfg || CONFIG).rate / 12, n = years * 12;
    if (pay <= 0 || n <= 0) return 0;
    if (r === 0) return pay * n;
    return pay * (1 - Math.pow(1 + r, -n)) / r;
  }

  /* inputs (all money in ILS): status il|oleh|abroad, own none|sell|keep, age, income (net monthly),
     otherLoans (monthly), equity, existing (true = existing home bought through an agent) */
  function estimate(inp, cfg) {
    var c = cfg || CONFIG;
    var ltv = c.ltv[inp.status][inp.own];
    var schedule = taxSchedule(inp.status, inp.own);
    var years = termYears(inp.age, c);
    var monthlyRoom = Math.max(0, inp.income * c.ptiCap - (inp.otherLoans || 0));
    var incomeLoan = loanFromPayment(monthlyRoom, years, c);
    var equity = Math.max(0, inp.equity);

    function need(p) { return p + purchaseTax(p, schedule, c) + otherCosts(p, inp.existing, c).total; }
    function feasible(p) { return equity + Math.min(ltv * p, incomeLoan) >= need(p); }

    var lo = 0, hi = equity + incomeLoan + 1, i, mid;
    for (i = 0; i < 80; i++) { mid = (lo + hi) / 2; if (feasible(mid)) lo = mid; else hi = mid; }
    var price = lo;
    var tax = purchaseTax(price, schedule, c);
    var costs = otherCosts(price, inp.existing, c);
    var loan = Math.max(0, Math.min(need(price) - equity, ltv * price, incomeLoan));
    var monthly = payment(loan, years, c);
    // what stops the price going higher: the financing share (so the savings) or the repayment the income allows
    var limit = years <= 0 || incomeLoan <= 0 ? 'income' : (ltv * price < incomeLoan - 1 ? 'savings' : 'income');
    return {
      price: price, loan: loan, monthly: monthly, years: years, ltv: ltv, ltvUsed: price > 0 ? loan / price : 0,
      tax: tax, taxSchedule: schedule, lawyer: costs.lawyer, agent: costs.agent,
      equityUsed: Math.min(equity, need(price) - loan), incomeLoan: incomeLoan, monthlyRoom: monthlyRoom,
      limit: limit
    };
  }

  var api = { CONFIG: CONFIG, estimate: estimate, purchaseTax: purchaseTax, otherCosts: otherCosts,
    taxSchedule: taxSchedule, payment: payment, loanFromPayment: loanFromPayment, termYears: termYears };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.IH4UCalc = api;
})(this);
