import {useCallback,useEffect,useState} from 'react';
import type {FormEvent,ReactNode} from 'react';
import type {Session} from '@supabase/supabase-js';
import {Activity,CalendarDays,Home,Menu,Plus,Wallet,X,LogOut} from 'lucide-react';
import {Brand,Password} from './Auth';
import {supabase} from './lib/supabase';
import {day,dateLabel,defaults,due,errorMessage,money,parseCents,shift,total} from './lib/finance';
import type {Account,AgendaEvent,Category,Company,Kind,Preferences,Transaction} from './lib/finance';

const db = supabase!;
const navigation = [['Início',Home],['Movimentações',Activity],['Agenda',CalendarDays],['Menu',Menu]] as const;
type Section = typeof navigation[number][0] | 'Empresas'|'Contas e categorias'|'A pagar e receber'|'Configurações';
type Editor = {type:'empresa';row?:Company}|{type:'lançamento';row?:Transaction;kind?:Kind}|{type:'evento';date:string}|{type:'conta'|'categoria'};
type Records = {companies:Company[]; rows:Transaction[]; accounts:Account[]; categories:Category[]; events:AgendaEvent[]};
const empty:Records = {companies:[],rows:[],accounts:[],categories:[],events:[]};

async function readRows<T>(table:string,columns:string,softDelete=true):Promise<T[]> {
  const output:T[] = [];
  const size = 500;
  for (let start=0;;start+=size) {
    let query = db.from(table).select(columns).order('id').range(start,start+size-1);
    if (softDelete) query = query.is('deleted_at',null);
    const {data,error} = await query;
    if (error) throw error;
    const page = data as T[];
    output.push(...page);
    if (page.length<size) return output;
  }
}

function Options({rows}:{rows:{id:string;nome:string}[]}) {
  return rows.map(row=><option key={row.id} value={row.id}>{row.nome}</option>);
}

function Dialog({title,children,close}:{title:string;children:ReactNode;close:()=>void}) {
  const [node,setNode] = useState<HTMLDialogElement|null>(null);
  useEffect(()=>{node?.showModal();return ()=>node?.close();},[node]);
  return <dialog className="editor" ref={setNode} onCancel={event=>{event.preventDefault();close();}}>
    <div className="modal-head"><h2>{title}</h2><button type="button" className="icon-btn" aria-label="Fechar" onClick={close}><X/></button></div>
    {children}
  </dialog>;
}

export function Dashboard({session}:{session:Session}) {
  const user = session.user;
  const storageKey = 'boost-finance-preferences-'+user.id;
  const [prefs,setPrefs] = useState<Preferences>(()=>{
    try {return {...defaults,...JSON.parse(localStorage.getItem(storageKey)??'{}')};} catch {return defaults;}
  });
  const [company,setCompany] = useState(prefs.company);
  const [records,setRecords] = useState(empty);
  const [section,setSection] = useState<Section>('Início');
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [editor,setEditor] = useState<Editor|null>(null);
  const [confirm,setConfirm] = useState<{title:string;execute:()=>Promise<void>}|null>(null);
  const [name,setName] = useState(String(user.user_metadata.nome??''));
  const load = useCallback(async ()=>{
    try {
      const [companies,rows,accounts,categories,events] = await Promise.all([
        readRows<Company>('empresas','id,nome,cor,deleted_at',false),
        readRows<Transaction>('lancamentos','id,tipo,valor,descricao,data,status,empresa_id,conta_id,categoria_id,data_vencimento'),
        readRows<Account>('contas','id,nome,empresa_id,saldo_inicial'),
        readRows<Category>('categorias','id,nome,tipo'),
        readRows<AgendaEvent>('agenda_eventos','id,titulo,descricao,data_inicio,data_fim,empresa_id',false),
      ]);
      setRecords({companies,rows:rows.sort((a,b)=>b.data.localeCompare(a.data)),accounts,categories,events});
    } catch(error) {setNotice(errorMessage(error));}
    finally {setLoading(false);}
  },[]);
  useEffect(()=>{void load();},[load]);
  useEffect(()=>{
    localStorage.setItem(storageKey,JSON.stringify(prefs));
    const media = matchMedia('(prefers-color-scheme: dark)');
    function apply(){ document.documentElement.dataset.theme = (prefs.theme==='system'?media.matches:prefs.theme==='dark')?'dark':'light'; }
    apply();
    media.addEventListener('change',apply);
    return ()=>{media.removeEventListener('change',apply);delete document.documentElement.dataset.theme;};
  },[prefs,storageKey]);

  const active = records.companies.filter(row=>!row.deleted_at);
  const scope = company==='all'||company==='personal'||records.companies.some(row=>row.id===company)?company:'all';
  const within = (row:{empresa_id:string|null})=>scope==='all'||row.empresa_id===(scope==='personal'?null:scope);
  const rows = records.rows.filter(within);
  const display = (value:number)=>prefs.hidden?'••••••':money(value);
  const close = ()=>{if(!busy){setEditor(null);setConfirm(null);setNotice('');}};
  const open = (value:Editor)=>{setNotice('');setEditor(value);};
  const show = (value:Section)=>{setNotice('');setSection(value);};
  async function run(action:()=>Promise<void>,refresh=true,success='') {
    setNotice('');
    setBusy(true);
    try {
      await action();
      setEditor(null);
      setConfirm(null);
      setNotice(success);
      if (refresh) await load();
    } catch(error) {setNotice(errorMessage(error));}
    finally {setBusy(false);}
  }
  async function saveEditor(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const form = new FormData(event.currentTarget);
    const value = (key:string)=>String(form.get(key)??'').trim();
    await run(async ()=>{
      const nome = value('nome');
      const empresa_id = value('empresa')||null;
      if(editor.type==='empresa'){
        if(!nome) throw new Error('Informe o nome da empresa.');
        const {error} = editor.row ? await db.from('empresas').update({nome}).eq('id',editor.row.id) :
          await db.from('empresas').insert({nome});
        if(error) throw error;
      } else if(editor.type==='lançamento'){
        if (!value('descricao')) throw new Error('Informe uma descrição.');
        const payload = {descricao:value('descricao'),tipo:value('tipo'),valor:parseCents(value('valor')),data:value('data'),
          data_vencimento:value('vencimento')||null,status:value('status'),empresa_id,conta_id:value('conta')||null,categoria_id:value('categoria')||null};
        const {error} = editor.row ? await db.from('lancamentos').update(payload).eq('id',editor.row.id) :
          await db.from('lancamentos').insert(payload);
        if(error) throw error;
      } else if(editor.type==='evento'){
        if (!nome) throw new Error('Informe o título do evento.');
        const start = new Date(value('inicio'));
        const end = value('fim')?new Date(value('fim')):null;
        if(end && end<start) throw new Error('O término deve ser posterior ao início.');
        const {error} = await db.from('agenda_eventos').insert({titulo:nome,descricao:value('descricao')||null,
          data_inicio:start.toISOString(),data_fim:end?.toISOString()??null,empresa_id});
        if(error) throw error;
      } else {
        if (!nome) throw new Error('Informe um nome válido.');
        const {error} = editor.type==='conta' ? await db.from('contas').insert({nome,tipo:value('tipo'),empresa_id}) :
          await db.from('categorias').insert({nome,tipo:value('tipo')});
        if(error) throw error;
      }
    });
  }

  function archive(table:'empresas'|'lancamentos',id:string,title:string) {
    setNotice('');
    setConfirm({title,execute:async()=>{
      const {error} = await db.from(table).update({deleted_at:new Date().toISOString()}).eq('id',id);
      if(error) throw error;
      if(table==='empresas'&&scope===id) setCompany('all');
    }});
  }
  const actions = {
    edit:(row:Transaction)=>open({type:'lançamento',row}),
    remove:(row:Transaction)=>archive('lancamentos',row.id,'Excluir este lançamento?'),
    pay:(row:Transaction)=>void run(async()=>{
      const {error}=await db.from('lancamentos').update({status:'pago'}).eq('id',row.id).eq('status','pendente');
      if(error) throw error;
    }),
  };
  const logout = ()=>void run(async()=>{const {error}=await db.auth.signOut({scope:'local'});if(error)throw error;},false);
  const companyChoices = <><option value="all">Todas as empresas</option><option value="personal">Finanças pessoais</option><Options rows={active}/>
    {records.companies.filter(row=>row.deleted_at&&row.id===scope).map(row=><option value={row.id} key={row.id}>{row.nome} (arquivada)</option>)}</>;
  const nav = (mobile:boolean)=>navigation.map(([label,Icon])=>{
    const selected = section===label||(label==='Menu'&&!navigation.some(([item])=>item===section));
    return <button key={label} className={mobile?(selected?'selected':''):(selected?'nav-item active':'nav-item')} aria-current={selected?'page':undefined} onClick={()=>show(label)}><Icon size={20}/><span>{label}</span></button>;
  });
  return <div className="app-shell">
    <aside className="sidebar"><Brand/><nav aria-label="Navegação principal">{nav(false)}</nav>
      <div className="side-bottom"><div className="user-label"><b>{name||'Minha conta'}</b><small>{user.email}</small></div><button className="icon-btn" aria-label="Sair" onClick={logout}><LogOut/></button></div>
    </aside>
    <main className="main">
      <header className="topbar"><h1>{section}</h1><div className="top-actions"><select aria-label="Empresa ativa" value={scope} onChange={event=>setCompany(event.target.value)}>{companyChoices}</select></div></header>
      {notice&&!editor&&!confirm&&<p className="notice" role="status">{notice}</p>}
      {loading?<p role="status">Carregando dados…</p>:<>
        {section==='Início'&&<Overview rows={rows} accounts={records.accounts.filter(within)} display={display} alerts={prefs.alerts} actions={actions} open={show}/>}
        {section==='Movimentações'&&<Movements rows={rows} records={records} display={display} actions={actions}/>}
        {section==='Agenda'&&<Agenda rows={rows} events={records.events.filter(within)} add={date=>open({type:'evento',date})} edit={actions.edit} alerts={prefs.alerts}/>}
        {section==='A pagar e receber'&&<Bills rows={rows} display={display} actions={actions} add={kind=>open({type:'lançamento',kind})}/>}
        {section==='Menu'&&<div className="panel menu-grid">{(['Empresas','Contas e categorias','A pagar e receber','Configurações'] as const).map(item=><button key={item} onClick={()=>show(item)}>{item}</button>)}<button onClick={logout}>Sair</button></div>}
        {section==='Empresas'&&<section className="panel"><div className="panel-head"><h2>Empresas</h2><button className="primary" onClick={()=>open({type:'empresa'})}>Nova empresa</button></div>
          {!records.companies.length&&<p>Nenhuma empresa cadastrada.</p>}
          {records.companies.map(row=><article className="list-row" key={row.id}><span>{row.nome}{row.deleted_at?' (arquivada)':''}</span>
            {row.deleted_at?<button className="link" disabled={busy} onClick={()=>void run(async()=>{
              const {error}=await db.from('empresas').update({deleted_at:null}).eq('id',row.id);if(error)throw error;
            })}>Reativar</button>:<div className="row-actions">
              <button className="link" onClick={()=>open({type:'empresa',row})}>Editar</button>
              <button className="link" onClick={()=>archive('empresas',row.id,'Arquivar esta empresa?')}>Arquivar</button>
            </div>}
          </article>)}
        </section>}
        {section==='Contas e categorias'&&<div className="stats"><section className="panel"><div className="panel-head"><h2>Contas</h2><button className="primary" onClick={()=>open({type:'conta'})}>Nova conta</button></div>
          {records.accounts.filter(within).map(row=><p key={row.id}>{row.nome}</p>)}</section>
          <section className="panel"><div className="panel-head"><h2>Categorias</h2><button className="primary" onClick={()=>open({type:'categoria'})}>Nova categoria</button></div>
          {records.categories.map(row=><p key={row.id}>{row.nome} · {row.tipo}</p>)}</section></div>}
        {section==='Configurações'&&<div className="settings">
          <section className="panel"><h2>Preferências</h2>
            <label>Tema<select value={prefs.theme} onChange={event=>setPrefs({...prefs,theme:event.target.value as Preferences['theme']})}><option value="system">Automático</option><option value="light">Claro</option><option value="dark">Escuro</option></select></label>
            <label className="check"><input type="checkbox" checked={prefs.hidden} onChange={event=>setPrefs({...prefs,hidden:event.target.checked})}/>Ocultar valores</label>
            <label>Moeda<select defaultValue="BRL"><option value="BRL">Real brasileiro (BRL)</option></select></label>
            <label className="check"><input type="checkbox" checked={prefs.alerts} onChange={event=>setPrefs({...prefs,alerts:event.target.checked})}/>Mostrar alertas de vencimento no app</label>
            <label>Empresa padrão<select value={prefs.company} onChange={event=>setPrefs({...prefs,company:event.target.value})}>{companyChoices}</select></label>
          </section>
          <form className="panel" onSubmit={event=>{
            event.preventDefault();
            const nome=String(new FormData(event.currentTarget).get('nome')??'').trim();
            void run(async()=>{if(!nome)throw new Error('Informe seu nome completo.');
              const {error}=await db.auth.updateUser({data:{nome}});if(error)throw error;setName(nome);
            },false,'Perfil atualizado.');
          }}><h2>Perfil</h2><label>Nome<input name="nome" required defaultValue={name}/></label><label>E-mail<input readOnly value={user.email||''}/></label><button className="primary" disabled={busy}>Salvar perfil</button></form>
          <form className="panel" onSubmit={event=>{
            event.preventDefault();
            const form=event.currentTarget;
            const values=new FormData(form);
            void run(async()=>{
              const currentPassword=String(values.get('current-password')??'');
              const verification = await db.auth.signInWithPassword({email:user.email!,password:currentPassword});
              if (verification.error) throw verification.error;
              const {error}=await db.auth.updateUser({password:String(values.get('password'))});if(error)throw error;form.reset();
            },false,'Senha atualizada.');
          }}><h2>Segurança</h2><label>Senha atual<input name="current-password" required type="password" autoComplete="current-password"/></label><Password label="Nova senha"/><button className="primary" disabled={busy}>Alterar senha</button></form>
        </div>}
      </>}
      <button className="fab" onClick={()=>open({type:'lançamento'})} aria-label="Adicionar lançamento"><Plus/></button>
      <nav className="mobile-nav" aria-label="Navegação móvel">{nav(true)}</nav>
    </main>
    {editor&&<Dialog title={(editor.type==='lançamento'||editor.type==='empresa')&&editor.row?'Editar '+editor.type:'Adicionar '+editor.type} close={close}>
      <EditorForm editor={editor} records={records} scope={scope} submit={saveEditor} busy={busy} notice={notice}/>
    </Dialog>}
    {confirm&&<Dialog title={confirm.title} close={close}><div className="row-actions">
      <button className="link" disabled={busy} onClick={close}>Cancelar</button><button className="primary" disabled={busy} onClick={()=>void run(confirm.execute)}>Confirmar</button>
    </div>{notice&&<p className="notice" role="alert">{notice}</p>}</Dialog>}
  </div>;
}

function EditorForm({editor,records,scope,submit,busy,notice}:{editor:Editor;records:Records;scope:string;submit:(event:FormEvent<HTMLFormElement>)=>void;busy:boolean;notice:string}) {
  const tx = editor.type==='lançamento'?editor.row:undefined;
  const [kind,setKind] = useState<Kind>(tx?.tipo??(editor.type==='lançamento'?editor.kind:undefined)??'saída');
  const [company,setCompany] = useState(tx?tx.empresa_id??'':scope==='all'||scope==='personal'?'':scope);
  const [account,setAccount] = useState(tx?.conta_id??'');
  const [category,setCategory] = useState(tx?.categoria_id??'');
  const companies = records.companies.filter(row=>!row.deleted_at||row.id===company);
  const companyField = <label>Empresa<select name="empresa" value={company} onChange={event=>{setCompany(event.target.value);setAccount('');}}><option value="">Finanças pessoais</option><Options rows={companies}/></select></label>;
  const kindField = <label>Tipo<select name="tipo" value={kind} onChange={event=>{setKind(event.target.value as Kind);setCategory('');}}><option value="saída">Saída</option><option value="entrada">Entrada</option></select></label>;
  return <form className="form-stack" onSubmit={submit}>
    {editor.type==='lançamento'?<>
      {kindField}
      <label>Descrição<input name="descricao" required maxLength={240} defaultValue={tx?.descricao}/></label>
      <label>Valor (R$)<input name="valor" required inputMode="decimal" placeholder="0,00" defaultValue={tx?(tx.valor/100).toFixed(2).replace('.',','):''}/></label>
      <div className="form-grid"><label>Data<input name="data" type="date" required defaultValue={tx?.data??day()}/></label>
      <label>Vencimento<input name="vencimento" type="date" defaultValue={tx?.data_vencimento??''}/></label></div>
      {companyField}
      <div className="form-grid">
        <label>Conta<select name="conta" value={account} onChange={event=>setAccount(event.target.value)}><option value="">Sem conta</option>
          <Options rows={records.accounts.filter(row=>row.empresa_id===(company||null))}/>
          {account&&!records.accounts.some(row=>row.id===account&&row.empresa_id===(company||null))&&<option value={account}>Conta anterior</option>}
        </select></label>
        <label>Categoria<select name="categoria" value={category} onChange={event=>setCategory(event.target.value)}><option value="">Sem categoria</option>
          <Options rows={records.categories.filter(row=>row.tipo===kind)}/>
          {category&&!records.categories.some(row=>row.id===category&&row.tipo===kind)&&<option value={category}>Categoria anterior</option>}
        </select></label>
      </div>
      <label>Status<select name="status" defaultValue={tx?.status??'pendente'}><option value="pendente">Pendente</option><option value="pago">Pago</option></select></label>
    </>:<>
      <label>{editor.type==='evento'?'Título':'Nome'}<input name="nome" required maxLength={120} defaultValue={editor.type==='empresa'?editor.row?.nome:undefined}/></label>
      {editor.type==='evento'&&<><label>Descrição<input name="descricao" maxLength={240}/></label><label>Início<input name="inicio" type="datetime-local" required defaultValue={editor.date+'T09:00'}/></label><label>Término<input name="fim" type="datetime-local"/></label>{companyField}</>}
      {editor.type==='conta'&&<><label>Tipo<select name="tipo"><option value="conta corrente">Conta corrente</option><option value="caixa">Caixa</option><option value="reserva">Reserva</option></select></label>{companyField}</>}
      {editor.type==='categoria'&&kindField}
    </>}
    {notice&&<p className="notice" role="alert">{notice}</p>}
    <button className="primary full" disabled={busy}>{busy?'Salvando…':'Salvar'}</button>
  </form>;
}

type ListProps = {rows:Transaction[];display:(value:number)=>string;actions:{edit:(row:Transaction)=>void;remove:(row:Transaction)=>void;pay:(row:Transaction)=>void}};
function TransactionList({rows,display,actions,group=false}:{group?:boolean}&ListProps) {
  if(!rows.length) return <p className="empty">Nenhum lançamento encontrado.</p>;
  return <div>{rows.map((row,index)=><div key={row.id}>
    {group&&rows[index-1]?.data!==row.data&&<h3 className="date-group">{dateLabel(row.data)}</h3>}
    <article className="list-row"><div className="tx-info"><strong>{row.descricao||'Sem descrição'}</strong><small>{row.tipo} · {row.status} · {dateLabel(row.data)}</small></div>
      <strong className={row.tipo==='entrada'?'green':'red'}>{row.tipo==='entrada'?'+':'−'}{display(row.valor)}</strong>
      <div className="row-actions">
        {row.status==='pendente'&&<button className="link" onClick={()=>actions.pay(row)}>Marcar como pago</button>}
        <button className="link" onClick={()=>actions.edit(row)}>Editar</button>
        <button className="link" onClick={()=>actions.remove(row)}>Excluir</button>
      </div>
    </article>
  </div>)}</div>;
}

function Movements({records,...list}:{records:Records}&ListProps) {
  const [query,setQuery] = useState('');
  const [type,setType] = useState('');
  const [category,setCategory] = useState('');
  const [start,setStart] = useState('');
  const [end,setEnd] = useState('');
  const rows = list.rows.filter(row=>(!type||row.tipo===type)&&(!category||row.categoria_id===category)&&
    (!start||row.data>=start)&&(!end||row.data<=end)&&row.descricao.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR')));
  return <section className="panel"><div className="filters">
    <label>Pesquisar<input type="search" value={query} onChange={event=>setQuery(event.target.value)}/></label>
    <label>Tipo<select value={type} onChange={event=>setType(event.target.value)}><option value="">Todos</option><option value="entrada">Entrada</option><option value="saída">Saída</option></select></label>
    <label>Categoria<select value={category} onChange={event=>setCategory(event.target.value)}><option value="">Todas</option><Options rows={records.categories}/></select></label>
    <label>De<input type="date" value={start} onChange={event=>setStart(event.target.value)}/></label>
    <label>Até<input type="date" min={start||undefined} value={end} onChange={event=>setEnd(event.target.value)}/></label>
  </div><TransactionList {...list} rows={rows} group/></section>;
}

function Overview({accounts,alerts,open,...list}:{accounts:Account[];alerts:boolean;open:(section:Section)=>void}&ListProps) {
  const today = new Date();
  const todayKey = day(today);
  const month = todayKey.slice(0,7);
  const previous = day(new Date(today.getFullYear(),today.getMonth()-1,1)).slice(0,7);
  const paid = list.rows.filter(row=>row.status==='pago'&&row.data<=todayKey);
  const current = paid.filter(row=>row.data.startsWith(month));
  const prior = paid.filter(row=>row.data.startsWith(previous));
  const income = total(current,'entrada');
  const expense = total(current,'saída');
  const balance = accounts.reduce((sum,account)=>sum+account.saldo_inicial,0)+total(paid,'entrada')-total(paid,'saída');
  const endOfMonth = new Date(today.getFullYear(),today.getMonth()+1,0).getDate();
  const pending = list.rows.filter(row=>row.status==='pendente');
  const reserved = total(pending.filter(row=>due(row).slice(0,7)<=month),'saída');
  const daily = Math.max(0,Math.floor((balance-reserved)/(endOfMonth-today.getDate()+1)));
  const days = Array.from({length:7},(_,index)=>{
    const date=day(shift(today,index-6));
    const rows=paid.filter(row=>row.data===date);
    return {date,income:total(rows,'entrada'),expense:total(rows,'saída')};
  });
  const max = Math.max(1,...days.flatMap(item=>[item.income,item.expense]));
  const near = pending.filter(row=>due(row)<=day(shift(today,7))).sort((a,b)=>due(a).localeCompare(due(b)));
  return <>
    <section className="hero-card"><div><span>Saldo consolidado</span><h2>{list.display(balance)}</h2><small>Saldo inicial das contas e movimentações pagas até hoje</small></div><div className="hero-symbol"><Wallet/></div></section>
    <div className="stats"><article className="stat-card"><span>Entradas do mês</span><strong className="green">{list.display(income)}</strong><small>Mês anterior {list.display(total(prior,'entrada'))}</small></article>
      <article className="stat-card"><span>Saídas do mês</span><strong className="red">{list.display(expense)}</strong><small>Mês anterior {list.display(total(prior,'saída'))}</small></article></div>
    <div className="stats"><section className="panel"><h2>Quanto posso gastar hoje</h2><strong className="metric">{list.display(daily)}</strong><p className="muted">Saldo menos os pagamentos pendentes até o fim do mês, dividido pelos dias restantes.</p></section>
      <section className="panel"><h2>Resumo financeiro</h2><p>{!list.rows.length?'Cadastre movimentações para acompanhar seu fluxo de caixa.':income>=expense?'As entradas pagas cobrem as saídas pagas deste mês.':'As saídas pagas superam as entradas pagas deste mês.'}</p></section></div>
    <section className="panel"><h2>Últimos sete dias</h2>
      {list.display(0)==='••••••'?<p>Valores ocultos</p>:<div className="chart">{days.map(item=><div key={item.date} className="chart-day" title={dateLabel(item.date)+' · entradas '+money(item.income)+' · saídas '+money(item.expense)}>
        <div className="bars"><span style={{height:100*item.income/max+'%'}}/><span style={{height:100*item.expense/max+'%'}}/></div><small>{item.date.slice(-2)}</small>
      </div>)}</div>}
      <div className="chart-legend"><span className="green">Entradas</span><span className="red">Saídas</span></div>
    </section>
    <section className="panel"><div className="panel-head"><h2>Próximos vencimentos</h2><button className="link" onClick={()=>open('A pagar e receber')}>Ver contas</button></div>
      {!near.length&&<p>Nenhum vencimento nos próximos sete dias.</p>}
      {near.slice(0,6).map(row=><div className="list-row" key={row.id}><span>{row.descricao}</span><span className={alerts&&due(row)<todayKey?'red':''}>{dateLabel(due(row))}{alerts&&due(row)<todayKey?' · vencido':''}</span><strong>{list.display(row.valor)}</strong></div>)}
    </section>
    <section className="panel"><div className="panel-head"><h2>Movimentações recentes</h2><button className="link" onClick={()=>open('Movimentações')}>Ver todas</button></div><TransactionList {...list} rows={list.rows.slice(0,5)}/></section>
  </>;
}

function Bills({add,...list}:{add:(kind:Kind)=>void}&ListProps) {
  const [tab,setTab] = useState<'entrada'|'saída'|'pago'>('saída');
  const overdue = list.rows.filter(row=>row.status==='pendente'&&due(row)<day());
  const shown = list.rows.filter(row=>tab==='pago'?row.status==='pago':row.status==='pendente'&&row.tipo===tab);
  return <section className="panel">
    <div className="panel-head"><h2>Total vencido</h2><button className="primary" onClick={()=>add(tab==='entrada'?'entrada':'saída')}>Criar lançamento</button></div>
    <p>A pagar {list.display(total(overdue,'saída'))} · A receber {list.display(total(overdue,'entrada'))}</p>
    <div className="segmented bill-tabs">{([['saída','A pagar'],['entrada','A receber'],['pago','Pagas']] as const).map(([id,label])=><button key={id} className={tab===id?'chosen':''} aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</div>
    <TransactionList {...list} rows={shown}/>
  </section>;
}

function Agenda({rows,events,add,edit,alerts}:{rows:Transaction[];events:AgendaEvent[];add:(date:string)=>void;edit:(row:Transaction)=>void;alerts:boolean}) {
  const [offset,setOffset] = useState(0);
  const now = new Date();
  const monday = shift(now,-((now.getDay()+6)%7)+offset*7);
  return <section className="panel">
    <div className="panel-head"><h2>Semana de {dateLabel(day(monday))}</h2><button className="primary" onClick={()=>add(offset===0?day(now):day(monday))}>Novo evento</button></div>
    <div className="row-actions week"><button className="link" onClick={()=>setOffset(offset-1)}>Semana anterior</button><button className="link" onClick={()=>setOffset(0)}>Hoje</button><button className="link" onClick={()=>setOffset(offset+1)}>Próxima semana</button></div>
    <div className="calendar">{Array.from({length:7},(_,index)=>{
      const date=shift(monday,index);
      const key=day(date);
      return <article key={key} className={key===day(now)?'calendar-today':''}>
        <h3>{date.toLocaleDateString('pt-BR',{weekday:'short',day:'numeric'})}</h3>
        {rows.filter(row=>row.status==='pendente'&&due(row)===key).map(row=><button className={alerts&&key<day(now)?'red':''} key={row.id} onClick={()=>edit(row)}>{row.descricao}{alerts&&key<day(now)?' · vencido':''}</button>)}
        {events.filter(event=>day(new Date(event.data_inicio))===key).map(event=><div key={event.id}><strong>{event.titulo}</strong><small>{new Date(event.data_inicio).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</small>{event.descricao&&<p>{event.descricao}</p>}</div>)}
      </article>;
    })}</div>
  </section>;
}
