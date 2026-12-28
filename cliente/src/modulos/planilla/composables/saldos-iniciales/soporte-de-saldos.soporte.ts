import type { SaldoInicial } from '../../servicios/saldos-iniciales.api';

/** Un saldo de ejemplo para las pruebas; lo que no se dice vale cero. */
export const saldoDeEjemplo = (cambios: Partial<SaldoInicial> = {}): SaldoInicial => ({
  id: 's1',
  trabajadorId: 't1',
  trabajadorNombre: 'Ana López',
  trabajadorCodigo: 'T-001',
  relacionId: 'r1',
  fechaDeInicioDeLaRelacion: '2020-03-01',
  fechaDeCorte: '2026-12-31',
  ordinarioDesdeDic: '0.00',
  ordinarioDesdeJul: '1500.00',
  promedioUltimos6Meses: '0.00',
  diasDeVacacionesPendientes: '7.50',
  diasSuspendidosDesdeDic: null,
  diasSuspendidosDesdeJul: null,
  provisionAguinaldo: '100.10',
  provisionBono14: '200.20',
  provisionVacaciones: '0.00',
  provisionIndemnizacion: '300.30',
  isrRetenidoEnElAnio: '0.00',
  aguinaldoPagadoDelPeriodo: '0.00',
  bono14PagadoDelPeriodo: '0.00',
  promedioDiarioDeVacaciones: '0.00',
  aguinaldoPendientePeriodoAnterior: '0.00',
  bono14PendientePeriodoAnterior: '0.00',
  ...cambios,
});
