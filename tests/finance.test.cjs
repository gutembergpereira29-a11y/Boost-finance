const test = require('node:test');
const assert = require('node:assert/strict');
require('../site-original/finance.js');
const {interest,payoff,installments,balance,projection} = globalThis.BoostFinanceMath;

test('calcula juros mensais e arredonda meio centavo', () => {
  assert.equal(interest(10005,1000),1001);
  assert.deepEqual(payoff([{balance:10000,rate:1000}],6000,'avalanche'),{months:2,interest:1500});
  assert.equal(payoff([{balance:10000,rate:1000}],1000,'snowball'),null);
});

test('a ordem de pagamento afeta o total de juros', () => {
  const debts=[{balance:12000,rate:700},{balance:3000,rate:200}];
  assert.ok(payoff(debts,4000,'avalanche').interest < payoff(debts,4000,'snowball').interest);
});

test('parcelas preservam exatamente o total e rejeitam valores inválidos', () => {
  assert.deepEqual(installments(1000,3),[334,333,333]);
  assert.throws(()=>installments(2,3),RangeError);
});

test('saldo soma movimentações em centavos e rejeita frações', () => {
  assert.equal(balance(1234,[500,-700]),1034);
  assert.throws(()=>balance(100,[1.1]),RangeError);
});

test('projeção considera vencidos e permite excluir recebimentos', () => {
  const days=['2026-11-27','2026-11-28','2026-11-29'];
  const changes=[{date:'2026-11-26',cents:-1500},{date:days[1],cents:700},{date:days[2],cents:-100}];
  assert.deepEqual(projection(1000,days,changes),[-500,200,100]);
  assert.deepEqual(projection(1000,days,changes,false),[-500,-500,-600]);
});
