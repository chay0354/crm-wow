import { NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'wow_dashboard_session';
const TTL = 86400 * 7;
function equal(a,b) {
  const x=Buffer.from(a),y=Buffer.from(b);
  return x.length===y.length && timingSafeEqual(x,y);
}
function sign(value,password) { return createHmac('sha256',password).update(value).digest('hex'); }
function valid(token,password) {
  const [expiry,mac]=String(token||'').split('.');
  return Boolean(mac && Number(expiry)>Date.now() && equal(mac,sign(expiry,password)));
}
function login(error=false) {
  return new NextResponse(`<!doctype html><html lang="he" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>כניסה למערכת Wowindow</title><style>body{margin:0;background:#f4f6fa;color:#17233a;font-family:Arial,sans-serif;display:grid;place-items:center;min-height:100vh}main{background:white;padding:32px;border-radius:16px;width:min(320px,80vw);box-shadow:0 8px 32px #0001}input,button{box-sizing:border-box;width:100%;padding:14px;border-radius:8px;font-size:16px;margin-top:12px}input{border:1px solid #ccd3df}button{background:#174bc5;color:white;border:0;cursor:pointer}p{color:#b42318}</style><main><h1>Wowindow</h1><h2>כניסה למערכת</h2><form method="post" action="/dashboard-login"><label for="password">סיסמה</label><input id="password" name="password" type="password" autocomplete="current-password" required autofocus>${error?'<p>סיסמה שגויה</p>':''}<button>כניסה</button></form></main></html>`,{status:error?401:200,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
}
export async function proxy(request) {
  const password=process.env.DASHBOARD_PASSWORD;
  if(!password) return new NextResponse('Dashboard password not configured',{status:503});
  const path=request.nextUrl.pathname;
  if(path==='/dashboard-login' && request.method==='POST'){
    if(request.headers.get('origin')!==request.nextUrl.origin) return new NextResponse('Forbidden',{status:403});
    let given;try{given=(await request.formData()).get('password');}catch{return login(true);}
    if(typeof given!=='string'||!equal(given,password))return login(true);
    const expiry=String(Date.now()+TTL*1000);
    const res=NextResponse.redirect(new URL('/',request.url),303);
    res.cookies.set(COOKIE,expiry+'.'+sign(expiry,password),{httpOnly:true,secure:true,sameSite:'strict',path:'/',maxAge:TTL});
    return res;
  }
  if(valid(request.cookies.get(COOKIE)?.value,password))return NextResponse.next();
  if(request.method!=='GET'||path.startsWith('/api/'))return new NextResponse('Authentication required',{status:401});
  return login();
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico).*)']};
