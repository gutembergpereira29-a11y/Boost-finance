import {useState} from 'react';
import type {FormEvent} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import {Eye,EyeOff} from 'lucide-react';
import {supabase} from './lib/supabase';
import {errorMessage} from './lib/finance';

export function Brand() {
  return <div className="brand"><div className="brand-mark">B</div><b>Boost Finance</b></div>;
}

export function Password({label='Senha',autoComplete='new-password',minLength=8}:{label?:string;autoComplete?:string;minLength?:number}) {
  const [visible,setVisible] = useState(false);
  return <label>{label}<div className="password">
    <input name="password" required minLength={minLength} type={visible?'text':'password'} autoComplete={autoComplete}/>
    <button className="icon-btn" type="button" aria-label={visible?'Ocultar senha':'Mostrar senha'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff/>:<Eye/>}</button>
  </div></label>;
}

export function Auth({mode,recovery=false,onReset}:{mode:'login'|'signup'|'forgot'|'reset';recovery?:boolean;onReset?:()=>void}) {
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const navigate = useNavigate();
  const labels = {login:'Entrar',signup:'Criar conta',forgot:'Enviar link de recuperação',reset:'Salvar nova senha'};
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setNotice('');
    const values = new FormData(event.currentTarget);
    const email = String(values.get('email')??'').trim();
    const password = String(values.get('password')??'');
    try {
      if (mode==='forgot') {
        const {error} = await supabase.auth.resetPasswordForEmail(email,{redirectTo:location.origin+'/reset-password'});
        if (error) throw error;
        setNotice('Se o endereço estiver cadastrado, você receberá um link de recuperação.');
      } else if (mode==='signup') {
        const nome = String(values.get('name')??'').trim();
        if (!nome) throw new Error('Informe seu nome completo.');
        const {data,error} = await supabase.auth.signUp({email,password,options:{data:{nome},emailRedirectTo:location.origin+'/login'}});
        if (error) throw error;
        if (data.session) navigate('/');
        else setNotice('Confira seu e-mail para confirmar o cadastro.');
      } else if (mode==='reset') {
        if (!recovery) return;
        const {error} = await supabase.auth.updateUser({password});
        if (error) throw error;
        onReset?.();
        navigate('/',{replace:true});
      } else {
        const {error} = await supabase.auth.signInWithPassword({email,password});
        if (error) throw error;
        navigate('/',{replace:true});
      }
    } catch(error) {setNotice(errorMessage(error));}
    finally {setBusy(false);}
  }
  return <main className="auth-wrap"><div className="auth-card"><Brand/>
    <h1>{({login:'Bem-vindo de volta',signup:'Crie sua conta',forgot:'Recuperar senha',reset:'Definir nova senha'})[mode]}</h1>
    {mode==='reset'&&!recovery ? <p role="alert">Abra o link de recuperação recebido por e-mail ou solicite um novo.</p> :
      <form onSubmit={submit}>
        {mode==='signup'&&<label>Nome completo<input name="name" required autoComplete="name" maxLength={120}/></label>}
        {mode!=='reset'&&<label>E-mail<input name="email" required type="email" autoComplete="email"/></label>}
        {mode!=='forgot'&&<Password label={mode==='reset'?'Nova senha':'Senha'} minLength={mode==='login'?1:8} autoComplete={mode==='login'?'current-password':'new-password'}/>}
        {mode==='login'&&<Link className="link forgot" to="/recuperar-senha">Esqueci minha senha</Link>}
        <button className="primary full" disabled={busy}>{busy?'Aguarde…':labels[mode]}</button>
      </form>}
    {notice&&<p className="notice" role="status">{notice}</p>}
    <p className="switch"><Link className="link" to={mode==='login'?'/cadastro':mode==='reset'?'/recuperar-senha':'/login'}>{mode==='login'?'Criar conta':mode==='reset'?'Solicitar novo link':'Voltar ao login'}</Link></p>
  </div></main>;
}
