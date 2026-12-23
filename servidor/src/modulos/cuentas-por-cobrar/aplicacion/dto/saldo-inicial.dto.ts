import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { EstadoDeLaCarga, FilaDeSaldoInicial } from '../puertos/puertos-de-saldos-iniciales.js';

/** Un saldo inicial como viaja en la API y en la auditoría; el dinero va como texto. */
export interface SaldoInicialDto extends Omit<
  FilaDeSaldoInicial,
  'totalCentavos' | 'saldoAlInicioCentavos' | 'saldoActualCentavos'
> {
  total: string;
  saldoPendiente: string;
  saldoActual: string;
}

export interface PaginaDeSaldosInicialesDto {
  carga: EstadoDeLaCarga;
  elementos: SaldoInicialDto[];
  total: number;
  pagina: number;
  limite: number;
}

export function saldoInicialDto(fila: FilaDeSaldoInicial): SaldoInicialDto {
  const { totalCentavos, saldoAlInicioCentavos, saldoActualCentavos, ...resto } = fila;
  return {
    ...resto,
    total: deCentavos(totalCentavos),
    saldoPendiente: deCentavos(saldoAlInicioCentavos),
    saldoActual: deCentavos(saldoActualCentavos),
  };
}
