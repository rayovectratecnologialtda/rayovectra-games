const root = document.querySelector('.tka-delete');
const project = 'https://vuubpkxsvpyyfmwymlnr.supabase.co';
// A publishable key can be used by browser clients. The privileged key lives
// only in the server function.
const publicKey = 'sb_publishable_yn3pgRrwli18etiQGvtUWw_NtlG6jmh';
const attemptKey = 'tka-account-deletion-pkce-v83';
const pageUrl = location.origin + location.pathname;
const signInPanel = document.querySelector('#tka-sign-in');
const confirmationForm = document.querySelector('#tka-confirm');
const confirmation = document.querySelector('#tka-confirmed');
const status = document.querySelector('#tka-status');
const identity = document.querySelector('#tka-identity');
const buttons = [...document.querySelectorAll('.tka-delete button')];
let session = null;
let attempt;
try { attempt = JSON.parse(sessionStorage.getItem(attemptKey)); }
catch { attempt = null; }
const language = new URLSearchParams(location.search).get('lang') === 'es' || attempt?.language === 'es'
  ? 'es' : root.dataset.lang;

const messages = {
  pt: {
    start: 'Escolha o mesmo método de entrada que usa no seu jogo.',
    loading: 'Aguarde…',
    account: 'Conta autenticada',
    failed: 'Não foi possível entrar. Escolha a conta novamente.',
    expired: 'Por segurança, entre novamente antes de confirmar a exclusão.',
    appleSignIn: 'Esta conta também está vinculada à Apple. Entre com Apple para concluir a exclusão.',
    retry: 'Não foi possível confirmar a exclusão. Entre novamente para verificar a conta e tentar outra vez.',
    success: 'Sua conta TURBOKAOS foi excluída. Você pode fechar esta página e voltar ao jogo.',
    manual: 'Para revogar também o acesso da Apple, abra Ajustes > sua Conta Apple > Iniciar sessão com a Apple, selecione TURBOKAOS e interrompa o uso dessa autorização.',
  },
  en: {
    start: 'Choose the same sign-in method you use in the game.',
    loading: 'Please wait…',
    account: 'Verified account',
    failed: 'Sign-in could not be completed. Please choose your account again.',
    expired: 'For your security, sign in again before confirming deletion.',
    appleSignIn: 'This account is also connected to Apple. Sign in with Apple to complete deletion.',
    retry: 'Deletion could not be confirmed. Sign in again to verify the account and retry.',
    success: 'Your TURBOKAOS account has been deleted. You can close this page and return to the game.',
    manual: 'To revoke Apple access as well, go to Settings > your Apple Account > Sign in with Apple, select TURBOKAOS, and stop using this authorization.',
  },
  es: {
    title: 'Eliminar cuenta · TURBOKAOS',
    intro: 'Inicia sesión con la misma cuenta que utilizas en TURBOKAOS para verificar tu identidad y eliminarla.',
    heading: 'Datos que se eliminarán',
    data: 'Tu perfil, nombre de piloto, progreso, garaje, autos, poderes, monedas, núcleos, trofeos, amistades y resultados vinculados a la cuenta.',
    retention: 'Los registros de transacciones necesarios para evitar la duplicación de compras o cumplir obligaciones legales pueden conservarse sin vínculo con la cuenta eliminada.',
    warning: 'La eliminación es definitiva. No podrás recuperar el progreso ni los artículos de la cuenta.',
    signIn: 'Verifica tu identidad',
    google: 'Entrar con Google',
    apple: 'Entrar con Apple',
    legacy: 'Cuenta antigua de correo electrónico',
    email: 'Correo electrónico',
    password: 'Contraseña',
    enter: 'Entrar',
    confirmation: 'Confirmo que deseo eliminar esta cuenta de forma definitiva y perder el progreso asociado.',
    delete: 'Eliminar mi cuenta',
    cancel: 'Cancelar y cambiar de cuenta',
    start: 'Elige el mismo método de acceso que utilizas en el juego.',
    loading: 'Espera…',
    account: 'Cuenta verificada',
    failed: 'No se pudo iniciar sesión. Elige tu cuenta otra vez.',
    expired: 'Por seguridad, inicia sesión de nuevo antes de confirmar la eliminación.',
    appleSignIn: 'Esta cuenta también está vinculada a Apple. Inicia sesión con Apple para completar la eliminación.',
    retry: 'No se pudo confirmar la eliminación. Verifica tu cuenta e inténtalo otra vez.',
    success: 'Tu cuenta de TURBOKAOS fue eliminada. Puedes cerrar esta página y volver al juego.',
    manual: 'Para revocar el acceso de Apple, abre Ajustes > tu Cuenta de Apple > Iniciar sesión con Apple, selecciona TURBOKAOS y deja de utilizar esa autorización.',
  },
};
const copy = messages[language] ?? messages.pt;
if (language === 'es') {
  document.documentElement.lang = 'es';
  for (const element of root.querySelectorAll('[data-tka-copy]')) {
    if (copy[element.dataset.tkaCopy]) element.textContent = copy[element.dataset.tkaCopy];
  }
  document.querySelector('main h1').textContent = copy.title;
  const headerDescription = document.querySelector('main h1 + p');
  if (headerDescription) headerDescription.textContent = copy.intro;
}

function say(message) { status.textContent = message; }
function busy(value) { for (const button of buttons) button.disabled = value; }
function clearSignIn(message) {
  session = null;
  confirmation.checked = false;
  confirmationForm.hidden = true;
  signInPanel.hidden = false;
  identity.textContent = '';
  busy(false);
  say(message);
}

async function request(path, method, body, accessToken) {
  const headers = { apikey: publicKey, 'Content-Type': 'application/json' };
  if (accessToken) headers.Authorization = 'Bearer ' + accessToken;
  const response = await fetch(project + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store', signal: AbortSignal.timeout(45000),
  });
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

function encoded(bytes) {
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function startOAuth(provider) {
  busy(true);
  say(copy.loading);
  try {
    const verifier = encoded(crypto.getRandomValues(new Uint8Array(48)));
    const challenge = encoded(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    sessionStorage.setItem(attemptKey, JSON.stringify({ provider, verifier, language, created: Date.now() }));
    const url = new URL(project + '/auth/v1/authorize');
    url.searchParams.set('provider', provider);
    url.searchParams.set('redirect_to', pageUrl);
    url.searchParams.set('code_challenge', challenge);
    url.searchParams.set('code_challenge_method', 's256');
    if (provider === 'google') url.searchParams.set('prompt', 'select_account');
    location.assign(url.href);
  } catch { clearSignIn(copy.failed); }
}

async function showAccount(auth, provider) {
  if (typeof auth.access_token !== 'string') throw Error('Missing session.');
  const result = await request('/auth/v1/user', 'GET', undefined, auth.access_token);
  if (!result.response.ok || !result.data.id) throw Error('Sign-in failed.');
  if ((result.data.identities ?? []).some(item => item.provider === 'apple') && provider !== 'apple') {
    clearSignIn(copy.appleSignIn);
    return;
  }
  session = {
    access: auth.access_token,
    provider,
    appleRefresh: provider === 'apple' ? auth.provider_refresh_token ?? null : null,
  };
  // Tokens remain in memory only, and are never placed in the page URL.
  identity.textContent = copy.account + ': ' + (result.data.email || result.data.id);
  signInPanel.hidden = true;
  confirmationForm.hidden = false;
  confirmation.checked = false;
  busy(false);
  say('');
}

async function completeOAuth(code) {
  busy(true);
  say(copy.loading);
  try {
    sessionStorage.removeItem(attemptKey);
    if (!attempt?.verifier || Date.now() - attempt.created > 15 * 60 * 1000 ||
        !['google', 'apple'].includes(attempt.provider)) throw Error('Expired sign-in.');
    const result = await request('/auth/v1/token?grant_type=pkce', 'POST', {
      auth_code: code, code_verifier: attempt.verifier,
    });
    if (!result.response.ok) throw Error('Sign-in failed.');
    await showAccount(result.data, attempt.provider);
  } catch { clearSignIn(copy.failed); }
}

for (const button of document.querySelectorAll('[data-provider]')) {
  button.addEventListener('click', () => startOAuth(button.dataset.provider));
}
document.querySelector('#tka-legacy').addEventListener('submit', async event => {
  event.preventDefault();
  if (!event.currentTarget.reportValidity()) return;
  const emailField = document.querySelector('#tka-email');
  const passwordField = document.querySelector('#tka-password');
  const credentials = { email: emailField.value.trim(), password: passwordField.value };
  passwordField.value = '';
  busy(true);
  say(copy.loading);
  try {
    const result = await request('/auth/v1/token?grant_type=password', 'POST', credentials);
    if (!result.response.ok) throw Error('Sign-in failed.');
    await showAccount(result.data, 'email');
  } catch { clearSignIn(copy.failed); }
  finally { credentials.password = ''; }
});

document.querySelector('#tka-cancel').addEventListener('click', () => {
  clearSignIn(copy.start);
});
confirmationForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (!session || !confirmation.checked) return;
  const active = session;
  busy(true);
  say(copy.loading);
  try {
    const result = await request('/functions/v1/account-deletion-v83', 'POST', {
      confirmation: 'DELETE_ACCOUNT',
      provider: active.provider,
      apple_refresh_token: active.appleRefresh,
    }, active.access);
    if (result.response.ok && result.data.deleted === true) {
      session = null;
      confirmation.checked = false;
      identity.textContent = '';
      signInPanel.hidden = true;
      confirmationForm.hidden = true;
      say(copy.success + (result.data.apple_manual_revoke ? '\n\n' + copy.manual : ''));
      return;
    }
    clearSignIn(result.data.error === 'apple_sign_in' ? copy.appleSignIn :
      result.response.status === 401 ? copy.expired : copy.retry);
  } catch { clearSignIn(copy.retry); }
  finally { active.access = ''; active.appleRefresh = null; }
});

const params = new URLSearchParams(location.search);
const code = params.get('code');
const oauthError = params.has('error') || params.has('error_description');
// Clean the authorization code or error from the address bar immediately.
if (code || oauthError || location.hash) {
  history.replaceState(null, '', pageUrl + (language === 'es' ? '?lang=es' : ''));
}
if (code) completeOAuth(code);
else if (oauthError) {
  try { sessionStorage.removeItem(attemptKey); } catch {}
  clearSignIn(copy.failed);
} else clearSignIn(copy.start);
