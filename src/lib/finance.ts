export type Kind = 'entrada' | 'saída';
export type Company = {id:string; nome:string; cor:string; deleted_at:string|null};
export type Account = {id:string; nome:string; empresa_id:string|null; saldo_inicial:number};
export type Category = {id:string; nome:string; tipo:Kind};
export type Transaction = {
  id:string; tipo:Kind; valor:number; descricao:string; data:string;
  status:'pago'|'pendente'; empresa_id:string|null; conta_id:string|null;
  categoria_id:string|null; data_vencimento:string|null;
};
export type AgendaEvent = {id:string; titulo:string; descricao:string|null; data_inicio:string; data_fim:string|null; empresa_id:string|null};
export type Preferences = {theme:'light'|'dark'|'system'; hidden:boolean; alerts:boolean; company:string};

export const defaults: Preferences = {theme:'system',hidden:false,alerts:true,company:'all'};
export const money = (value:number) => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(value/100);
export const dateLabel = (value:string) => new Date(value+'T12:00:00').toLocaleDateString('pt-BR');
export const day = (date = new Date()) => [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
export function shift(date:Date, days:number) {
  const result = new Date(date);
  result.setDate(result.getDate()+days);
  return result;
}
export const due = (row:Transaction) => row.data_vencimento || row.data;
export const total = (rows:Transaction[],kind:Kind) => rows.filter(row=>row.tipo===kind).reduce((sum,row)=>sum+row.valor,0);

export function parseCents(input:string) {
  const clean = input.trim();
  if (!/^\d+(?:[,.]\d{1,2})?$/.test(clean)) throw new Error('Informe um valor em reais com até duas casas decimais.');
  const [whole,fraction=''] = clean.split(/[,.]/);
  const cents = Number(whole)*100 + Number(fraction.padEnd(2,'0'));
  if (!Number.isSafeInteger(cents) || cents<=0) throw new Error('Informe um valor positivo dentro do limite.');
  return cents;
}

export function errorMessage(error:unknown) {
  const {code='',message=''} = (error ?? {}) as {code?:string;message?:string};
  const messages:Record<string,string> = {
    invalid_credentials:'E-mail ou senha incorretos.',
    email_not_confirmed:'Confirme seu e-mail antes de entrar.',
    over_email_send_rate_limit:'Limite de envio de e-mails atingido. Aguarde antes de tentar novamente.',
    over_request_rate_limit:'Muitas tentativas. Aguarde e tente novamente.',
    email_address_not_authorized:'O serviço de e-mail ainda não está habilitado para este endereço.',
    email_exists:'Já existe uma conta para este e-mail.',
    user_already_exists:'Já existe uma conta para este e-mail.',
    weak_password:'Escolha uma senha mais forte.',
    same_password:'Escolha uma senha diferente da atual.',
    otp_expired:'Este link expirou. Solicite um novo.',
    '23505':'Já existe um registro com estes dados.',
    '23503':'Uma conta, categoria ou empresa selecionada está indisponível.',
    '42501':'Você não tem permissão para realizar esta operação.',
  };
  return messages[code] ?? (/^[A-ZÁÉÍÓÚ][^\n]*[áéíóúãõç]/.test(message) && error instanceof Error
    ? message : 'Não foi possível concluir. Confira os dados e tente novamente.');
}
