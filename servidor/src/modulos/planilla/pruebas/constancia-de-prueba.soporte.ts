import type { ComputoDeFiniquitoDto } from '../aplicacion/dto/computo-de-finiquito.dto.js';
import type { LineaImprimible } from '../aplicacion/dto/impresion.dto.js';
import { lineaDePrueba } from './dobles-de-impresion.js';

/** Unas vacaciones de finiquito con suspensión, saldo inicial y días gozados por adelantado. */
export const computoDePrueba = (cambios: Partial<ComputoDeFiniquitoDto> = {}): ComputoDeFiniquitoDto => ({
  reciboId: 'recibo-1',
  prestacion: 'vacaciones',
  periodoDePrestacion: null,
  computoDesde: '2026-03-10',
  computoHasta: '2026-12-27',
  diasComputados: '293.00',
  ventanaDesde: '2025-12-28',
  ventanaHasta: '2026-12-27',
  metodo: 'promedio',
  baseDeLaVentana: '10000.00',
  salarioUsado: '36.21',
  salarioAlternativo: null,
  divisorAnual: 365,
  diasDeDerecho: '12.04',
  diasGozados: '5.00',
  diasPendientesIniciales: '0.00',
  calculado: '254.94',
  yaPagado: '0.00',
  yaPagadoPorCondicion: '0.00',
  saldoInicialAl: '2026-05-24',
  yaPagadoPorSaldoInicial: '0.00',
  pendienteDelSaldoInicial: '0.00',
  cerradoAlCorte: false,
  diasDelSaldoInicial: '0.00',
  diasACuentaDelSaldoInicial: '5.00',
  diasPagados: '7.04',
  cuentaPorAnio: null,
  diasSuspendidos: 21,
  diasDelPromedio: 293,
  suspendidosDelPeriodo: null,
  suspensionPorDeclarar: false,
  monto: '254.94',
  provisionado: '0.00',
  ...cambios,
});

export const lineaDeVacaciones = (cambios: Partial<LineaImprimible> = {}): LineaImprimible =>
  lineaDePrueba({
    naturaleza: 'vacaciones_compensadas',
    nombreDelConcepto: 'Vacaciones compensadas',
    cantidad: '293.00',
    valor: '36.2100',
    monto: '254.94',
    ...cambios,
  });
