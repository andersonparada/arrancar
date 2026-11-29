import { dividirRedondeando } from '../aritmetica-fiscal.js';
import { motivoConNotas, motivoSinNotas } from './motivo-del-ajuste-por-notas.js';
import { esDeFacturaEspecial } from './reglas-de-retencion.js';
import type { RetencionRecibida } from './retencion-recibida.js';

/** Lo que una nota de crédito cambia de una retención: su monto y el motivo. */
export interface CambioPorNotaDeCredito {
  retencionId: string;
  monto: number;
  motivoDelAjuste: string | null;
}

export interface ResultadoDelAjustePorNotas {
  cambios: CambioPorNotaDeCredito[];
  avisos: string[];
}

export const AVISO_DE_RETENCION_YA_DESCONTADA =
  'El cliente ya descontó esa retención: pídale la constancia por el monto descontado.';

/**
 * `original × (total − notas) ÷ total`, redondeado al centavo (a la mitad hacia arriba). Las notas nunca pasan del total
 * de la factura; si lo hicieran, la retención queda en cero.
 */
export function montoProporcional(original: number, factura: { total: number; notasDeCredito: number }): number {
  const restante = Math.max(0, factura.total - factura.notasDeCredito);
  if (factura.total <= 0 || restante >= factura.total) return original;
  return Number(dividirRedondeando(BigInt(original) * BigInt(restante), BigInt(factura.total)));
}

/**
 * El monto de partida de las notas de crédito para un monto que ya viene rebajado por las notas vigentes: equivale a
 * `monto × total ÷ (total − notas)`, con tope en la base. Sin notas (o con la factura anulada del todo) es el mismo monto.
 */
export function montoSinNotas(monto: number, base: number, factura: { total: number; notasDeCredito: number }): number {
  const restante = factura.total - factura.notasDeCredito;
  if (factura.notasDeCredito <= 0 || factura.total <= 0 || restante <= 0) return monto;
  const equivalente = Number(dividirRedondeando(BigInt(monto) * BigInt(factura.total), BigInt(restante)));
  return Math.min(equivalente, base);
}

/** Solo se ajusta lo que el cliente no ha descontado ni amparado con una constancia, y que viene de una regla de la factura. */
const sePuedeAjustar = (retencion: RetencionRecibida): boolean =>
  retencion.estado === 'vigente' &&
  retencion.constanciaId === null &&
  retencion.descontadaEn === null &&
  !esDeFacturaEspecial(retencion.regla);

const estaDescontadaSinConstancia = (retencion: RetencionRecibida): boolean =>
  retencion.estado === 'vigente' && retencion.constanciaId === null && retencion.descontadaEn !== null;

/**
 * Ajusta en proporción las retenciones de una factura cuando se registra, se anula o se elimina una nota de crédito
 * (§7.1 paso 6, V-9): cada una pasa a `original × (total − Σ notas vigentes) ÷ total`. Las que ya tienen constancia no se
 * tocan (lo devuelto de más es saldo a favor del cliente, lo produce la cartera); las descontadas sin constancia
 * tampoco, con un aviso. Sin notas vigentes, vuelven a su monto original. Devuelve solo lo que cambia.
 */
export function ajustarPorNotasDeCredito(
  retenciones: readonly RetencionRecibida[],
  factura: { total: number; notasDeCredito: number; motivo: string },
): ResultadoDelAjustePorNotas {
  const cambios: CambioPorNotaDeCredito[] = [];
  for (const retencion of retenciones.filter(sePuedeAjustar)) {
    const monto = montoProporcional(retencion.montoAntesDeNotas, factura);
    const motivoDelAjuste =
      factura.notasDeCredito > 0
        ? motivoConNotas(factura.motivo, retencion.motivoDelAjuste)
        : motivoSinNotas(retencion, monto);
    if (monto === retencion.monto && motivoDelAjuste === retencion.motivoDelAjuste) continue;
    cambios.push({ retencionId: retencion.id, monto, motivoDelAjuste });
  }
  const hayDescontadas = factura.notasDeCredito > 0 && retenciones.some(estaDescontadaSinConstancia);
  return { cambios, avisos: hayDescontadas ? [AVISO_DE_RETENCION_YA_DESCONTADA] : [] };
}

/** El motivo que queda en la retención ajustada por la nota de crédito que se acaba de registrar. */
export const motivoDeLaNotaDeCredito = (nota: { serie: string | null; numero: string }): string =>
  `Ajuste por la nota de crédito ${nota.serie ? `${nota.serie}-` : ''}${nota.numero}`;

/** El motivo cuando se recalcula con las notas que quedan vigentes (al anular o eliminar una). */
export const MOTIVO_DE_LAS_NOTAS_VIGENTES = 'Ajuste por las notas de crédito vigentes';
