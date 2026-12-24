/** El día que se estaba anotando al vencer la sesión, para volver a él al entrar. Solo identificadores y fecha. */
const LLAVE = 'arrancar.dia-por-seguir';

export interface DiaPorSeguir {
  cuadrillaId: string;
  fecha: string;
}

export const recordarElDia = ({ cuadrillaId, fecha }: DiaPorSeguir): void =>
  sessionStorage.setItem(LLAVE, JSON.stringify({ cuadrillaId, fecha }));

/** Se toma una sola vez. */
export function tomarElDia(): DiaPorSeguir | null {
  const escrito = typeof sessionStorage === 'undefined' ? null : sessionStorage.getItem(LLAVE);
  if (!escrito) return null;
  sessionStorage.removeItem(LLAVE);
  return JSON.parse(escrito) as DiaPorSeguir;
}
