import { PrecioDeLaborInvalido } from './errores-de-labor.js';

const FORMA_DEL_PRECIO = /^\d{1,10}(\.\d{1,4})?$/;

/** Un precio vigente (no anulado). */
export interface PrecioVigente {
  id: string;
  formaDeLaborId: string;
  /** Nulo: precio general. */
  localidadId: string | null;
  precio: string;
  vigenteDesde: string;
  /** Solo lo llevan las rebajas. */
  motivo: string | null;
}

export interface DestinoDelPrecio {
  formaDeLaborId: string;
  localidadId: string | null;
  fecha: string;
}

/** El precio en diezmilésimas, sin pasar por `float`. @throws PrecioDeLaborInvalido */
export function enDiezmilesimas(precio: string): bigint {
  if (!FORMA_DEL_PRECIO.test(precio)) {
    throw new PrecioDeLaborInvalido('Escriba el precio como un número positivo con hasta cuatro decimales.');
  }
  const [entero = '0', decimales = ''] = precio.split('.');
  const valor = BigInt(entero) * 10_000n + BigInt(decimales.padEnd(4, '0'));
  if (valor <= 0n) throw new PrecioDeLaborInvalido('El precio debe ser mayor que cero.');
  return valor;
}

/** El de la finca con la vigencia más reciente que no pase de la fecha; si no hay, el general con la misma regla (§5.3). */
export function precioQueRige(precios: readonly PrecioVigente[], destino: DestinoDelPrecio): PrecioVigente | null {
  const de = (localidadId: string | null) =>
    precios
      .filter((p) => p.formaDeLaborId === destino.formaDeLaborId && p.localidadId === localidadId)
      .filter((p) => p.vigenteDesde <= destino.fecha)
      .reduce<PrecioVigente | null>((r, p) => (r === null || p.vigenteDesde > r.vigenteDesde ? p : r), null);
  return (destino.localidadId === null ? null : de(destino.localidadId)) ?? de(null);
}
