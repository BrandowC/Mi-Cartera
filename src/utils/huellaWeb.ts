/**
 * Face ID o huella en la PWA, con el estándar WebAuthn del navegador.
 * Es una llave del celular que solo responde si reconoce a su dueño; sirve
 * para desbloquear la app, igual que el PIN. El rostro o la huella nunca salen
 * del celular.
 */
const aTexto = (datos: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(datos)));
const aBytes = (texto: string) => Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));
const azar = () => crypto.getRandomValues(new Uint8Array(32));

export async function hayLectorWeb(): Promise<boolean> {
  if (typeof window === 'undefined' || !window.PublicKeyCredential) return false;
  return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
}

export const nombreLectorWeb = () => (/iPhone|iPad/.test(navigator.userAgent) ? 'Face ID' : 'Huella');

/** Crea la llave de este celular (pide Face ID o huella). Devuelve su identificador. */
export async function crearLlaveWeb(): Promise<string | null> {
  const llave = (await navigator.credentials.create({
    publicKey: {
      challenge: azar(),
      rp: { name: 'Mi Cartera' },
      user: { id: azar(), name: 'Mi Cartera', displayName: 'Mi Cartera' },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null;
  return llave ? aTexto(llave.rawId) : null;
}

export async function comprobarLlaveWeb(id: string): Promise<boolean> {
  const respuesta = await navigator.credentials.get({
    publicKey: {
      challenge: azar(),
      allowCredentials: [{ type: 'public-key', id: aBytes(id), transports: ['internal'] }],
      userVerification: 'required',
      timeout: 60_000,
    },
  });
  return Boolean(respuesta);
}
