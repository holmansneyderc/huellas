import React, { useEffect, useState } from 'react';

import { signUpProfessional } from '../data/supabaseApi';

type CoordinatorAuthStatus = 'signed-out' | 'checking' | 'allowed' | 'denied';

interface CoordinatorAccessViewProps {
  status: CoordinatorAuthStatus;
  error: string | null;
  isConfigured: boolean;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignOut: () => void;
}

export const CoordinatorAccessView: React.FC<CoordinatorAccessViewProps> = ({
  status,
  error,
  isConfigured,
  onSignIn,
  onSignOut,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [signup, setSignup] = useState(false);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState('');
  const [signupError, setSignupError] = useState('');
  useEffect(() => {
    const result = new URLSearchParams(window.location.hash.slice(1));
    if (!result.has('access_token') && !result.has('error')) return;
    history.replaceState(null, '', window.location.pathname + window.location.search);
    if (result.has('error')) {
      setSignupError('El enlace de verificación venció o ya fue utilizado. Si ya confirmaste tu correo, inicia sesión.');
    } else if (result.get('type') === 'signup') {
      setNotice('Correo verificado. Inicia sesión para activar tu registro profesional.');
    }
  }, []);
  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!signup) { await onSignIn(email, password); return; }
    setPending(true);
    setSignupError('');
    try {
      await signUpProfessional(email.trim(), password);
      setNotice('Revisa tu correo para verificar la cuenta y luego inicia sesión con la dirección registrada por coordinación.');
      setPassword('');
      setSignup(false);
    } catch (err) { setSignupError(err instanceof Error ? err.message : 'No se pudo crear la cuenta.'); }
    finally { setPending(false); }
  };

  return (
    <main className="flex-1 max-w-2xl w-full mx-auto px-page-margin py-gutter-xl">
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl">
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Acceso a Huella en Casa clase 16 dec
        </h1>

        {!isConfigured ? (
          <div className="mt-gutter-md text-light-on-surface-variant">
            <p>Configura estas variables en un archivo local .env.local para conectar Supabase:</p>
            <pre className="mt-gutter-sm overflow-x-auto rounded bg-light-surface-container-low p-gutter-md text-body-sm">
              VITE_SUPABASE_URL
              {'\n'}VITE_SUPABASE_ANON_KEY
            </pre>
            <p className="mt-gutter-sm">
              Usa la URL y la clave pública anon del proyecto. Nunca pongas una clave
              service_role en el navegador.
            </p>
          </div>
        ) : status === 'checking' ? (
          <p className="mt-gutter-md text-light-on-surface-variant" role="status">
            Validando la cuenta y su perfil...
          </p>
        ) : status === 'denied' ? (
          <div className="mt-gutter-md flex flex-col gap-gutter-md">
            <p className="text-light-error" role="alert">
              {error || 'La cuenta no tiene acceso activo de coordinación.'}
            </p>
            <p className="text-light-on-surface-variant">
              Se requiere un perfil activo con rol coordinator, admin o professional en public.profiles.
            </p>
            <button
              type="button"
              onClick={onSignOut}
              className="w-fit rounded bg-light-primary px-gutter-lg py-gutter-md text-light-on-primary cursor-pointer"
            >
              Cerrar sesión
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-gutter-lg flex flex-col gap-gutter-md">
            <p className="text-light-on-surface-variant">
              {signup ? 'Usa la dirección que registró coordinación para activar tu acceso profesional.' : 'Inicia sesión de nuevo con una cuenta autorizada para consultar tus visitas.'}
            </p>
            {notice && <p role="status">{notice}</p>}
            {signupError && <p role="alert">{signupError}</p>}
            {error && !signup && (
              <p className="text-light-error" role="alert">
                {error}
              </p>
            )}
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Correo</span>
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Contraseña</span>
              <input
                type="password"
                autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 8 : undefined}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm"
              />
            </label>
            <button
              type="submit" disabled={pending}
              className="w-fit rounded bg-light-primary px-gutter-lg py-gutter-md text-light-on-primary cursor-pointer"
            >
              {signup ? 'Crear mi cuenta' : 'Iniciar sesión'}
            </button>
            <button type="button" disabled={pending} className="w-fit text-light-primary underline"
              onClick={() => { setSignup(!signup); setPassword(''); setNotice(''); setSignupError(''); }}>
              {signup ? 'Volver al inicio de sesión' : 'Crear cuenta profesional'}
            </button>
          </form>
        )}
      </section>
    </main>
  );
};
