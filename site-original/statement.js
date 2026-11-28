function statementOfx(text) {
  const field = (block,key) => block.match(new RegExp('<'+key+'\\b[^>]*>\\s*([^<\\r\\n]+)','i'))?.[1].trim() || '';
  return Array.from(text.matchAll(/<STMTTRN\b[^>]*>([\s\S]*?)(?=<\/STMTTRN>|<STMTTRN\b|<\/BANKTRANLIST>|$)/gi),([,block])=>{
    const date=field(block,'DTPOSTED').slice(0,8);
    const amount=field(block,'TRNAMT');
    const desc=field(block,'MEMO')||field(block,'NAME');
    return {d:/^\d{8}$/.test(date)?date.replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3'):null,
      desc,v:/^[+-]?\d+(?:[.,]\d{1,2})?$/.test(amount)?Number(amount.replace(',','.')):NaN};
  });
}

function statementPreview(rows) {
  const valid=rows.filter(row=>{
    if(!row.d || !row.desc || !Number.isSafeInteger(cents(row.v)) || !cents(row.v)) return false;
    const date=new Date(row.d+'T00:00:00Z');
    return !isNaN(date.getTime()) && date.toISOString().startsWith(row.d);
  });
  if (!valid.length) return toast('Não encontrei lançamentos válidos.');
  const accounts=S.acc.filter(row=>!row.deleted_at&&ctxOk(row));
  if (!accounts.length) return toast('Cadastre uma conta para importar o extrato.');
  const modal=$('#mod');
  modal.innerHTML=`<form><h2>Importar extrato</h2><p>${valid.length} lançamentos para revisar.</p>
    <label>Conta do extrato<select name="account" required>${accounts.map(row=>`<option value="${E(row.id)}">${E(row.n)}</option>`).join('')}</select></label>
    <div class="statement-rows">${valid.map((row,index)=>{
      const suggested=KW.find(([pattern])=>pattern.test(row.desc))?.[1]||'Outros';
      return `<div class="row"><div>${E(row.desc)}<small>${fd(row.d)} · ${R(row.v)}</small></div>
        <label>Categoria<select name="category-${index}">${[...new Set([...catL(),suggested])].map(category=>`<option ${category===suggested?'selected':''}>${E(category)}</option>`).join('')}</select></label></div>`;
    }).join('')}</div><div class="bar"><button class="btn">Confirmar importação</button><button type="button" class="btn g" onclick="$('#mod').className=''">Cancelar</button></div></form>`;
  modal.className='on';
  modal.querySelector('form').onsubmit=event=>{
    event.preventDefault();
    const selected=new FormData(event.currentTarget);
    const account=accounts.find(row=>row.id===selected.get('account'));
    if (!account) return toast('Selecione a conta do extrato.');
    const normalize=description=>description.trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
    const key=(date,signed,description)=>JSON.stringify([date,signed,normalize(description)]);
    const known=new Set(S.tx.filter(row=>row.acc===account.id&&['in','out'].includes(row.t))
      .map(row=>key(row.d,cents(row.v)*(row.t==='out'?-1:1),row.desc||'')));
    UN=JSON.stringify(S);
    let imported=0;
    valid.forEach((row,index)=>{
      const signed=cents(row.v);
      const signature=key(row.d,signed,row.desc);
      if(known.has(signature))return;
      known.add(signature);
      S.tx.push({id:uid(),t:signed<0?'out':'in',desc:row.desc,v:Math.abs(signed)/100,d:row.d,
        cat:selected.get('category-'+index),acc:account.id,co:account.co||'',rc:1});
      imported++;
    });
    if(imported){save();go(V);}
    modal.className='';
    toast(imported+' importado(s) e '+(valid.length-imported)+' duplicado(s) ignorado(s).');
  };
}
