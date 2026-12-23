import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { DivisionCubierta, ParcelaDeContrato } from '../../servicios/contratos.api';

/** Una fila de «Lotes que cubre»: una parcela del contrato o una división suya, con su sangría. */
export interface LoteCubierto {
  parcelaId: string;
  codigo: string;
  nombre: string;
  nivel: number;
  /** Los m² que cubre, si es una parcela escrita en el contrato y solo cubre una parte. */
  superficieM2: string | null;
  escrita: boolean;
  mandaOtro: DivisionCubierta['mandaOtro'];
}

const porCodigo = (a: DivisionCubierta, b: DivisionCubierta): number =>
  a.codigo.localeCompare(b.codigo, 'es', { numeric: true });

function divisionesBajo(madreId: string, nivel: number, divisiones: DivisionCubierta[]): LoteCubierto[] {
  return divisiones
    .filter((division) => division.madreId === madreId)
    .sort(porCodigo)
    .flatMap(({ parcelaId, codigo, nombre, mandaOtro }) => [
      { parcelaId, codigo, nombre, nivel, superficieM2: null, escrita: false, mandaOtro },
      ...divisionesBajo(parcelaId, nivel + 1, divisiones),
    ]);
}

/** Las parcelas del contrato y, debajo de cada una, sus divisiones; la escrita en el contrato no se repite. */
export function lotesCubiertos(parcelas: ParcelaDeContrato[], divisiones: DivisionCubierta[]): LoteCubierto[] {
  const escritas = new Set(parcelas.map(({ parcelaId }) => parcelaId));
  const solas = divisiones.filter(({ parcelaId }) => !escritas.has(parcelaId));
  return parcelas.flatMap(({ parcelaId, codigo, nombre, superficieM2 }) => [
    { parcelaId, codigo, nombre, nivel: 0, superficieM2, escrita: true, mandaOtro: null },
    ...divisionesBajo(parcelaId, 1, solas),
  ]);
}

/** Qué contrato manda en el lote, en vez de este. */
export function textoDeQuienManda({ numero, hasta }: NonNullable<DivisionCubierta['mandaOtro']>): string {
  return hasta ? `Manda el contrato ${numero} hasta el ${formatearFecha(hasta)}` : `Manda el contrato ${numero}`;
}
