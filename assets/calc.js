/* Calculator engine — all maths in one place, no dependencies.
   Conventions used everywhere on this site:
   - Contributions are made at the start of each month (annuity-due), the same
     assumption the site's original SIP calculator used.
   - Returns are compounded monthly at annualRate / 12.
   - Every function takes plain numbers in rupees and percent, and returns plain numbers. */

(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.Calc = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {

  function monthlyRate(annualPct) { return annualPct / 100 / 12; }

  /* 1. SIP: fixed monthly amount, annuity-due */
  function sip(monthly, annualPct, years) {
    var i = monthlyRate(annualPct), n = Math.round(years * 12);
    var bal = 0, invested = 0;
    for (var m = 0; m < n; m++) { bal = (bal + monthly) * (1 + i); invested += monthly; }
    return { invested: invested, maturity: bal, gain: bal - invested, months: n };
  }

  /* 2. Step-up SIP: instalment rises by stepUpPct once a year */
  function stepUpSip(monthly, annualPct, years, stepUpPct) {
    var i = monthlyRate(annualPct), n = Math.round(years * 12);
    var bal = 0, invested = 0, instalment = monthly, finalInstalment = monthly;
    for (var m = 0; m < n; m++) {
      if (m > 0 && m % 12 === 0) instalment = instalment * (1 + stepUpPct / 100);
      finalInstalment = instalment;
      bal = (bal + instalment) * (1 + i);
      invested += instalment;
    }
    return { invested: invested, maturity: bal, gain: bal - invested, finalInstalment: finalInstalment, months: n };
  }

  /* 3. Lumpsum: one amount compounded */
  function lumpsum(principal, annualPct, years) {
    var maturity = principal * Math.pow(1 + annualPct / 100, years);
    return { invested: principal, maturity: maturity, gain: maturity - principal };
  }

  /* 4. SWP: withdraw a fixed amount each month from a corpus */
  function swp(corpus, annualPct, monthlyWithdrawal, years) {
    var i = monthlyRate(annualPct), n = Math.round(years * 12);
    var bal = corpus, withdrawn = 0, depletedAt = null;
    for (var m = 0; m < n; m++) {
      bal = bal * (1 + i);
      if (bal < monthlyWithdrawal) { withdrawn += bal; bal = 0; depletedAt = m + 1; break; }
      bal -= monthlyWithdrawal; withdrawn += monthlyWithdrawal;
    }
    return {
      monthsLasted: depletedAt === null ? n : depletedAt,
      corpusLeft: bal,
      totalWithdrawn: withdrawn,
      depleted: depletedAt !== null,
      depletedAtMonth: depletedAt
    };
  }

  /* 5. Goal: monthly amount needed to reach a target (annuity-due) */
  function goal(target, annualPct, years) {
    var i = monthlyRate(annualPct), n = Math.round(years * 12);
    var factor = ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
    var monthly = target / factor;
    return {
      monthlyRequired: monthly,
      lumpsumToday: target / Math.pow(1 + annualPct / 100, years),
      totalContributions: monthly * n,
      months: n
    };
  }

  /* 6. CAGR between two values */
  function cagr(begin, end, years) {
    if (begin <= 0 || years <= 0) return { pct: NaN, multiple: NaN };
    return { pct: (Math.pow(end / begin, 1 / years) - 1) * 100, multiple: end / begin };
  }

  /* 7. Real (inflation-adjusted) return and today's-money value */
  function realReturn(nominalPct, inflationPct) {
    return ((1 + nominalPct / 100) / (1 + inflationPct / 100) - 1) * 100;
  }
  function realValue(futureValue, inflationPct, years) {
    return futureValue / Math.pow(1 + inflationPct / 100, years);
  }

  /* 8. Loan EMI and amortisation */
  function emi(principal, annualPct, months) {
    var i = annualPct / 100 / 12;
    var factor = Math.pow(1 + i, months);
    var payment = i === 0 ? principal / months : principal * i * factor / (factor - 1);
    var bal = principal, totalInterest = 0, schedule = [];
    for (var m = 1; m <= months; m++) {
      var interest = bal * i;
      var princ = payment - interest;
      if (m === months) { princ = bal; }
      bal = bal - princ;
      if (bal < 0.005) bal = 0;
      totalInterest += interest;
      schedule.push({ month: m, payment: interest + princ, interest: interest, principal: princ, balance: bal });
    }
    return {
      emi: payment,
      totalInterest: totalInterest,
      totalPayment: principal + totalInterest,
      months: months,
      schedule: schedule
    };
  }

  return {
    sip: sip,
    stepUpSip: stepUpSip,
    lumpsum: lumpsum,
    swp: swp,
    goal: goal,
    cagr: cagr,
    realReturn: realReturn,
    realValue: realValue,
    emi: emi
  };
});
