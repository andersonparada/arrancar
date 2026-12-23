import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { CobradoDeMas, Excluido, SaldosAFavor } from '../../servicios/tipos-de-reportes-de-cartera';
import { cifra } from './tabla-de-cartera';

const enDinero = (monto: string): string => cifra('', monto).valor;

/** Lo que los filtros dejan fuera, en una sola cifra; con un filtro activo se dice aunque sea cero. */
export const avisoDeExcluido = (fuera: string): string => `Fuera de los filtros: ${fuera}.`;

export function avisosDelFiltro(excluido: Partial<Excluido> | null): string[] {
  if (!excluido) return [];
  const partes = [
    excluido.porCobrar === undefined ? null : `${enDinero(excluido.porCobrar)} por cobrar`,
    excluido.aFavor === undefined ? null : `${enDinero(excluido.aFavor)} a favor`,
  ].filter((parte) => parte !== null);
  return [avisoDeExcluido(partes.join(' y '))];
}

export function avisoDeCobradoDeMas({ documentos, monto }: CobradoDeMas): string[] {
  if (!documentos) return [];
  return [
    `A esta fecha hay ${documentos} documentos cobrados de más por ${enDinero(monto)}. Pasa cuando un movimiento se registró con fecha anterior al día en que se reabrió el saldo: al anular un cobro o un castigo, o por una recuperación. Revise sus movimientos; no es dinero por devolver.`,
  ];
}

const DOCUMENTOS: Record<string, string> = { factura: 'la factura', comprobante_interno: 'el comprobante' };

/** Un renglón por documento cobrado de más, con los recibos anulados que lo explican. */
export function detalleDeCobradoDeMas({ corte, detalleDeMas }: SaldosAFavor): string[] {
  return detalleDeMas.map(({ tipo, documento, monto, cobrosAnulados }) => {
    const causa = cobrosAnulados
      .map(({ numero, fechaDeBaja }) => `el recibo ${numero}, anulado el ${formatearFecha(fechaDeBaja)}`)
      .join(' y ');
    const porque = causa ? `: cuenta ${causa}, y el que lo reemplazó` : '';
    return `Al ${formatearFecha(corte)}, ${DOCUMENTOS[tipo] ?? 'el documento'} ${documento} aparece con un cobro de más de ${enDinero(monto)}${porque}.`;
  });
}
