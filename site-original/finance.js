// All monetary arguments and results use integer cents.
(function (root) {
  function integer(value) {
    if (!Number.isSafeInteger(value)) throw new RangeError('Valor fora do limite de centavos.');
    return value;
  }

  function installments(total, count) {
    integer(total);
    if (!Number.isInteger(count) || count < 1 || count > 360 || total < count) {
      throw new RangeError('Informe um valor e número de parcelas válidos.');
    }
    const base = Math.floor(total / count);
    const remainder = total % count;
    return Array.from({length: count}, (_, index) => base + Number(index < remainder));
  }

  function interest(balance, basisPoints) {
    integer(balance);
    integer(basisPoints);
    if (balance < 0 || basisPoints < 0) throw new RangeError('Saldo e taxa devem ser positivos.');
    return integer(Number((BigInt(balance) * BigInt(basisPoints) + 5000n) / 10000n));
  }

  function payoff(debts, payment, order) {
    integer(payment);
    if (payment < 1) throw new RangeError('Informe um pagamento mensal maior que zero.');
    const queue = debts.map(debt => ({...debt})).filter(debt => debt.balance > 0);
    let totalInterest = 0;
    for (let month = 0; month <= 1200; month++) {
      const active = queue.filter(debt => debt.balance > 0);
      if (!active.length) return {months: month, interest: totalInterest};
      const charges = active.map(debt => interest(debt.balance, debt.rate));
      const monthlyInterest = charges.reduce((total, charge) => total + charge, 0);
      if (monthlyInterest >= payment || month === 1200) return null;
      totalInterest = integer(totalInterest + monthlyInterest);
      active.forEach((debt,index) => {debt.balance = integer(debt.balance + charges[index]);});
      active.sort(order === 'snowball' ? (a,b) => a.balance-b.balance : (a,b) => b.rate-a.rate || a.balance-b.balance);
      let remaining = payment;
      for (const debt of active) {
        const paid = Math.min(debt.balance,remaining);
        debt.balance -= paid;
        remaining -= paid;
        if (!remaining) break;
      }
    }
  }

  function balance(initial, changes) {
    return changes.reduce((value, delta) => integer(value + integer(delta)), integer(initial));
  }

  function projection(initial, days, changes, includeIncome = true) {
    const totals = new Map();
    const first = days[0];
    for (const {date, cents} of changes) {
      integer(cents);
      if (!includeIncome && cents > 0) continue;
      const key = date < first ? first : date;
      totals.set(key, balance(totals.get(key) ?? 0, [cents]));
    }
    let current = integer(initial);
    return days.map(date => {
      current = balance(current, [totals.get(date) ?? 0]);
      return current;
    });
  }

  const finance = {installments, interest, payoff, balance, projection};
  if (typeof module !== 'undefined' && module.exports) module.exports = finance;
  else root.BoostFinanceMath = finance;
})(globalThis);
