import {useEffect,useState} from 'react';
import {Navigate,Route,Routes} from 'react-router-dom';
import type {Session} from '@supabase/supabase-js';
import {supabase,configError} from './lib/supabase';
import {Auth} from './Auth';
import {Dashboard} from './Dashboard';

export default function App() {
  const [session,setSession] = useState<Session|null>(null);
  const [ready,setReady] = useState(false);
  const [recovery,setRecovery] = useState(false);
  useEffect(()=>{
    if (!supabase) {setReady(true);return;}
    const {data:{subscription}} = supabase.auth.onAuthStateChange((event,current)=>{
      if (event==='PASSWORD_RECOVERY') setRecovery(true);
      if (event==='SIGNED_OUT') setRecovery(false);
      setSession(current);
      setReady(true);
    });
    return ()=>subscription.unsubscribe();
  },[]);
  if (!ready) return <main className="loading-screen">Carregando Boost Finance…</main>;
  if (!supabase) return <main className="auth-wrap"><div className="auth-card"><h1>Configuração necessária</h1><p>{configError}</p></div></main>;
  return <Routes>
    <Route path="/login" element={session?<Navigate to="/" replace/>:<Auth key="login" mode="login"/>}/>
    <Route path="/cadastro" element={session?<Navigate to="/" replace/>:<Auth key="signup" mode="signup"/>}/>
    <Route path="/recuperar-senha" element={<Auth key="forgot" mode="forgot"/>}/>
    <Route path="/reset-password" element={<Auth key="reset" mode="reset" recovery={recovery&&!!session} onReset={()=>setRecovery(false)}/>}/>
    <Route path="*" element={recovery?<Navigate to="/reset-password" replace/>:session?<Dashboard key={session.user.id} session={session}/>:<Navigate to="/login" replace/>}/>
  </Routes>;
}
