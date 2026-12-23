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

/**
 * ¿El servidor rechazó el pedido, de modo que es seguro que no se registró? Sin conexión, con tiempo agotado, con un
 * fallo del servidor o si todavía está ocupado con lo mismo, no se sabe: el pago pudo entrar.
 */
export function esRechazoDefinitivo(error: unknown): boolean {
  if (!(error instanceof ErrorApi) || error.codigo === 'operacion_ocupada') return false;
  return error.estado >= 400 && error.estado < 500 && error.estado !== 408 && error.estado !== 429;
}
