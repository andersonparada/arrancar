import { tipoEscalado } from './conversion-de-montos';
import { formatearFecha, formatearTipoDeCambio } from './formato';

/** Lo que el servidor dice del tipo que rige en una fecha (`GET /api/tipos-de-cambio/vigente`). */
export interface TipoVigenteDeLaOperacion {
  moneda: string;
  fecha: string;
  fechaDelTipo: string | null;
  referencia: string | null;
  origen: 'banguat' | 'manual' | 'base' | null;
  exacto: boolean;
  motivoDelAnterior: 'dia_sin_calculo' | 'falta_publicacion' | null;
  utilizable: boolean;
}

const ORIGEN_EN_TEXTO = { banguat: 'Banguat', manual: 'ingreso manual', base: 'quetzal' } as const;

/** Si hay que pedir la confirmación del tipo anterior: solo cuando faltó una publicación esperada. */
export const requiereConfirmacion = (tipo: TipoVigenteDeLaOperacion): boolean =>
  tipo.utilizable && !tipo.exacto && tipo.motivoDelAnterior === 'falta_publicacion';

/** «Tipo de cambio: Q 7.64489 (Banguat, 20/11/2026)»; sin tipo, el aviso de que falta. */
export function textoDelTipo(tipo: TipoVigenteDeLaOperacion): string {
  if (!tipo.utilizable || !tipo.referencia) {
    return `No hay tipo de cambio de ${tipo.moneda} para el ${formatearFecha(tipo.fecha)}. Pide a soporte que lo cargue.`;
  }
  const origen = tipo.origen ? ORIGEN_EN_TEXTO[tipo.origen] : '';
  const dia = formatearFecha(tipo.fechaDelTipo ?? tipo.fecha);
  return `Tipo de cambio: Q ${formatearTipoDeCambio(tipo.referencia)} (${origen}, ${dia})`;
}

/** El aviso cuando se usó un tipo de un día anterior; `null` si el tipo es del día o no hay nada que avisar. */
export function avisoDelTipoAnterior(tipo: TipoVigenteDeLaOperacion): string | null {
  if (!tipo.utilizable || tipo.exacto || !tipo.referencia || !tipo.fechaDelTipo) return null;
  if (tipo.motivoDelAnterior === 'dia_sin_calculo') return null;
  const publicado = formatearFecha(tipo.fecha);
  const usado = formatearFecha(tipo.fechaDelTipo);
  return `No hay tipo de cambio publicado para el ${publicado}; se usó el del ${usado} (Q ${formatearTipoDeCambio(tipo.referencia)}).`;
}

/**
 * La diferencia, en porcentaje con un decimal y signo, del tipo escrito contra la referencia (`+1.2 %`); `null` si
 * alguno no es un tipo válido.
 */
export function diferenciaConLaReferencia(escrito: string, referencia: string | null): string | null {
  const propio = tipoEscalado(escrito);
  const base = referencia ? tipoEscalado(referencia) : null;
  if (propio === null || base === null) return null;
  const centesimas = ((propio - base) * 10000n) / base;
  const porcentaje = Math.round(Number(centesimas) / 10) / 10;
  return `${porcentaje > 0 ? '+' : ''}${porcentaje.toFixed(1)} %`;
}

/**
 * Qué queda escrito en «tipo acordado» cuando llega un tipo de referencia: la referencia nueva solo si el campo está
 * vacío o todavía tiene la referencia anterior (nadie lo tocó); un tipo que el operador escribió, o que el
 * formulario trajo guardado, se respeta.
 */
export function tipoEscritoTrasLaConsulta(escrito: string, anterior: string | null, nueva: string | null): string {
  if (!nueva) return escrito;
  const sinTocar = !escrito.trim() || (anterior !== null && escrito === formatearTipoDeCambio(anterior));
  return sinTocar ? formatearTipoDeCambio(nueva) : escrito;
}
