import { describe, expect, it } from 'vitest';
import { reciboDePrueba } from '../../pruebas/dobles-de-impresion.js';
import type { ComputoDeFiniquitoDto } from '../dto/computo-de-finiquito.dto.js';
import { armarConstancia } from './constancia-de-liquidacion.js';

const computo = (diasSuspendidos: number | null, diasDelPromedio: number | null) =>
  ({
    prestacion: 'vacaciones',
    periodoDePrestacion: null,
    diasComputados: '365.00',
    salarioUsado: '129.42',
    calculado: '1941.33',
    yaPagado: '0.00',
    yaPagadoPorCondicion: '0.00',
    yaPagadoPorSaldoInicial: '0.00',
    pendienteDelSaldoInicial: '0.00',
    diasDelSaldoInicial: null,
    monto: '1941.33',
    saldoInicialAl: null,
    cerradoAlCorte: false,
    diasSuspendidos,
    diasDelPromedio,
  }) as unknown as ComputoDeFiniquitoDto;

const notas = (version: number, unComputo: ComputoDeFiniquitoDto) =>
  armarConstancia(reciboDePrueba(), {
    computos: [unComputo],
    fechaDeFin: '2027-07-15',
    ordinaria: null,
    version,
  }).notas.join('\n');

describe('los días suspendidos en la constancia', () => {
  it('dice cuántos se sacaron del promedio', () => {
    expect(notas(3, computo(21, 91))).toContain('Días suspendidos: 21 de 91. El promedio se hizo sin esos días');
  });

  it('con todo el tiempo suspendido dice que se usó el último salario ordinario', () => {
    expect(notas(3, computo(91, 91))).toContain('se usó el último salario ordinario');
  });

  it('sin suspensión no dice nada, y lo emitido con la versión 2 se reimprime igual', () => {
    expect(notas(3, computo(null, null))).not.toContain('suspendidos');
    expect(notas(2, computo(21, 91))).not.toContain('suspendidos');
  });
});
