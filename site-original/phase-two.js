const debtTypes = [['cartao','Cartão'],['cheque','Cheque especial'],['emprestimo','Empréstimo'],['outra','Outra']];
let debtOrder='avalanche', debtPayment='', debtRows=[], debtState='idle', debtScope='', debtRequest=0;
const cents = value => Math.round(Number(value)*100);
const debtMoney = value => R(value/100);

async function loadDebts() {
  const request = ++debtRequest;
  const account = UID;
  debtScope = account;
  debtState = 'loading';
  let result;
  try {
    result = await sb.from('dividas').select('id,empresa_id,nome,tipo,valor_total,taxa_juros_mensal,parcela,vencimento')
      .is('deleted_at',null).order('created_at',{ascending:false});
  } catch {
    result = {error:true};
  }
  if (UID!==account || request!==debtRequest) return;
  debtState = result.error?'error':'ready';
  debtRows = result.data || [];
  if (V==='debt') go('debt');
}

function debtEditor(row={}) {
  form(row.id?'Editar dívida':'Nova dívida',[
    ['nome','Nome','text',row.nome],
    ['tipo','Tipo','select',debtTypes,row.tipo||'cartao'],
    ['valor','Saldo devedor (R$)','number',(row.valor_total||0)/100],
    ['taxa','Juros mensais (%)','number',row.taxa_juros_mensal||0],
    ['parcela','Parcela (R$)','number',(row.parcela||0)/100],
    ['vencimento','Vencimento','date',row.vencimento||T],
    ['empresa','Empresa','select', [['','Pessoal'],...S.cos.map(company=>[company.id,company.n])],row.empresa_id||'']
  ],values=>{
    const payload={nome:values.nome.trim(),tipo:values.tipo,valor_total:cents(values.valor),
      taxa_juros_mensal:cents(values.taxa)/100,parcela:cents(values.parcela),
      vencimento:values.vencimento||null,empresa_id:values.empresa||null};
    if (!payload.nome || !Number.isSafeInteger(payload.valor_total) || payload.valor_total<=0 ||
        !Number.isSafeInteger(payload.parcela) || payload.parcela<0 || !Number.isFinite(payload.taxa_juros_mensal) ||
        payload.taxa_juros_mensal<0 || payload.taxa_juros_mensal>1000) {
      return toast('Confira o nome, saldo devedor, parcela e taxa de juros.');
    }
    void saveDebt(row.id,payload);
  });
}

async function saveDebt(id,payload) {
  try {
    const {error}=id?await sb.from('dividas').update(payload).eq('id',id):
      await sb.from('dividas').insert(payload);
    if(error) throw error;
    toast('Dívida atualizada.');
    void loadDebts();
  } catch {toast('Não foi possível salvar a dívida.');}
}

function renderDebts() {
  if (debtScope!==UID || debtState==='idle') void loadDebts();
  if (debtState==='loading') return '<h1>Dívidas</h1><div class="card debt-skeleton" role="status">Carregando dívidas…</div>';
  if (debtState==='error') return '<h1>Dívidas</h1><p role="alert">Não foi possível carregar as dívidas.</p><button onclick="loadDebts();go(\'debt\')">Tentar novamente</button>';
  const rows=debtRows.filter(row=>ctxOk({co:row.empresa_id})).sort(debtOrder==='snowball'?
    (a,b)=>a.valor_total-b.valor_total:(a,b)=>b.taxa_juros_mensal-a.taxa_juros_mensal||a.valor_total-b.valor_total);
  return `<h1>Dívidas</h1><div class="bar"><button class="primary" onclick="debtEditor()">Nova dívida</button>
    <button onclick="debtOrder=debtOrder==='snowball'?'avalanche':'snowball';go('debt')">${debtOrder==='snowball'?'Menor dívida primeiro':'Maior juros primeiro'}</button></div>
    <div class="card">${rows.length?rows.map((row,index)=>`<div class="row"><div><strong>${index+1}. ${E(row.nome)}</strong>
    <small>${E(debtTypes.find(type=>type[0]===row.tipo)?.[1]||'Outra')} · ${row.vencimento?fd(row.vencimento):'Sem vencimento'}</small>
    <small>Parcela ${debtMoney(row.parcela)} · Juros mensais ${debtMoney(BoostFinanceMath.interest(row.valor_total,cents(row.taxa_juros_mensal)))}</small></div>
    <strong>${debtMoney(row.valor_total)}</strong><button onclick="debtEditor(debtRows.find(row=>row.id==='${row.id}'))">Editar</button>
    <button onclick="if(confirm('Arquivar esta dívida?'))saveDebt('${row.id}',{deleted_at:new Date().toISOString()})">Arquivar</button></div>`).join(''):'<p>Nenhuma dívida cadastrada.</p>'}</div>
    ${rows.length?`<form class="card" onsubmit="event.preventDefault();simulateDebt()"><h2>Simular quitação</h2>
    <label>Pagamento mensal (R$)<input name="debtPayment" type="number" min="0.01" step="0.01" required value="${E(debtPayment)}"></label>
    <button>Calcular</button><p id="debt-result" role="status"></p></form>`:''}`;
}

function simulateDebt() {
  debtPayment=$('[name=debtPayment]').value;
  const output=$('#debt-result');
  try {
    const debts=debtRows.filter(row=>ctxOk({co:row.empresa_id})).map(row=>({balance:row.valor_total,rate:cents(row.taxa_juros_mensal)}));
    const result=BoostFinanceMath.payoff(debts,cents(debtPayment),debtOrder);
    output.textContent=result?`Quitação em ${result.months} mês(es). Juros totais de ${debtMoney(result.interest)}.`:
      'O pagamento é insuficiente para quitar a dívida no horizonte simulado.';
  } catch {output.textContent='Confira o valor mensal informado.';}
}

function projectionScenarios(horizon) {
  const accounts=S.acc.filter(ctxOk);
  const opening=BoostFinanceMath.balance(0,accounts.map(account=>cents(bal(account))));
  const changes=S.bills.filter(row=>!row.paid&&ctxOk(row)).map(row=>({
    date:row.d,cents:cents(row.v)*(row.k==='rec'?1:-1)
  }));
  for (const card of S.cards) {
    const account=S.acc.find(row=>row.id===card.acc);
    if (!ctxOk({co:card.co||account?.co})) continue;
    for (const [month,invoice] of Object.entries(invs(card))) {
      if (!isPaid(card,month)&&invoice.total>0) changes.push({date:dueD(card,month),cents:-cents(invoice.total)});
    }
  }
  return [true,false].map(includeIncome=>{
    const days=Array.from({length:horizon+1},(_,i)=>add(T,i));
    return {days,values:BoostFinanceMath.projection(opening,days,changes,includeIncome)};
  });
}

function projectionComparison(horizon) {
  const names=['Com recebimentos previstos','Sem recebimentos pendentes'];
  return '<div class="cards">'+projectionScenarios(horizon).map(({days,values},index)=>{
    const negative=days.map((day,i)=>({day,value:values[i]})).filter(row=>row.value<0).slice(0,5);
    return `<div class="card"><h2>${names[index]}</h2><strong class="${values.at(-1)<0?'neg':''}">${debtMoney(values.at(-1))}</strong>
    ${HIDE?'':`<div aria-hidden="true">${lineSvg(values.map(value=>value/100),days.map((date,i)=>i%15===0?fd(date):''))}</div>`}
    ${negative.length?`<p>Primeiros dias com caixa negativo</p><ul>${negative.map(row=>`<li class="neg">${fd(row.day)} · faltam ${debtMoney(-row.value)}</li>`).join('')}</ul>`:'<p>Nenhum dia com caixa negativo no período.</p>'}</div>`;
  }).join('')+'</div>';
}

function readAlert(id) {
  S.read={...S.read,[id]:1};
  save();
  go('noti');
}

function readAllAlerts() {
  S.read={...S.read};
  for (const alert of alerts()) S.read[alert.id]=1;
  save();
  go('noti');
}

function renderAlerts() {
  return `<h1>Notificações</h1><div class="bar"><button onclick="readAllAlerts()">Marcar todas como lidas</button></div>${pushCard()}<div class="card">${alerts().map(alert=>
    `<div class="row"><div>${ic(alert.ic)} ${E(alert.t)}<small>${S.read?.[alert.id]?'Lida':'Não lida'}</small></div>
    ${S.read?.[alert.id]?'':`<button data-alert="${E(alert.id)}" onclick="readAlert(this.dataset.alert)">Marcar como lida</button>`}</div>`).join('')||'<p>Nenhuma notificação.</p>'}</div>`;
}
