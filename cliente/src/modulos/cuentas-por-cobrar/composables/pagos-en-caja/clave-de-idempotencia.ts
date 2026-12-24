import { ErrorApi } from '@/modulos/core/servicios/cliente-http';

/**
 * La clave que evita registrar dos veces un mismo pago: se repite mientras lo enviado no cambie (doble toque o
 * reintento tras un corte) y es nueva cuando cambia algo o cuando ya se registró.
 */
export function crearClaveDeIdempotencia(nueva: () => string = () => crypto.randomUUID()) {
  let intento: { clave: string; contenido: string } | null = null;
  return {
    para(contenido: unknown): string {
      const texto = JSON.stringify(contenido);
      if (intento?.contenido !== texto) intento = { clave: nueva(), contenido: texto };
      return intento.clave;
    },
    olvidar(): void {
      intento = null;
    },
  };
}

/** La sesión vencida o el permiso quitado se responden antes de mirar la clave: en un reintento no dicen nada. */
const SIN_MIRAR_LA_CLAVE = [401, 403];
/** Tiempo agotado y demasiadas solicitudes. */
const SIN_RESPUESTA_CLARA = [408, 429];

const esDelPedido = (estado: number): boolean => estado >= 400 && estado < 500 && !SIN_RESPUESTA_CLARA.includes(estado);

/**
 * ¿El servidor rechazó el pedido, de modo que es seguro que no se registró? Sin conexión, con tiempo agotado, con un
 * fallo del servidor o si todavía está ocupado con lo mismo, no se sabe: el pago pudo entrar. En un reintento, un 401
 * o un 403 tampoco dicen nada del primer envío.
 */
export function esRechazoDefinitivo(error: unknown, { esReintento = false } = {}): boolean {
  if (!(error instanceof ErrorApi) || error.codigo === 'operacion_ocupada') return false;
  if (esReintento && SIN_MIRAR_LA_CLAVE.includes(error.estado)) return false;
  return esDelPedido(error.estado);
}
