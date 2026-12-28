/** ENERO-3: los días suspendidos no bajan el salario diario de las vacaciones (dictamen laboral, CT arts. 65, 134 y 17). */
import { describe, expect, it } from 'vitest';
import { calcularFiniquito } from './finiquito.js';
import {
  avisosDe,
  entradaDePrueba,
  recibo,
  SALDO_AL_CIERRE_DE_2026,
  suspendido,
} from './suspension-en-el-promedio.soporte.js';
import type { ComputoDeFiniquito, EntradaDeFiniquito } from './tipos.js';

const entradaDeVacaciones = (cambios: Partial<EntradaDeFiniquito> = {}): EntradaDeFiniquito =>
  entradaDePrueba({ prestaciones: ['vacaciones'], ...cambios });

const vacaciones = (entrada: EntradaDeFiniquito): ComputoDeFiniquito => calcularFiniquito(entrada).computos[0]!;

const conConfiguracion = (cambios: Partial<EntradaDeFiniquito['configuracion']>) => ({
  ...entradaDePrueba().configuracion,
  ...cambios,
});

const SUELDO_DE_3600 = { unidad: 'mes' as const, monto: 360_000 };

/** La ventana del 16 de abril al 15 de julio: 91 días, trece semanas; el año de servicio, del 16 de julio al 15. */
const TRECE_SEMANAS = { fechaDeFin: '2027-07-15', antiguedadDesde: '2026-07-16' };
/** Tres semanas (21 días) suspendidas de esas trece. */
const TRES_SEMANAS = [suspendido('2027-05-03', '21')];
const sinLasTresSemanas = (antes: number, despues: number) => [
  recibo('2027-04-16', '2027-05-02', antes),
  recibo('2027-05-24', '2027-07-15', despues),
];

/** Lo extraordinario: Σ ordinario Q7,000 y Q700 de horas extra en los 70 días con salario. */
const conExtras = (desde: string, hasta: string, [ordinario, extra]: [number, number]) => ({
  desde,
  hasta,
  baseOrdinaria: ordinario,
  baseVacaciones: ordinario + extra,
});

describe('los dos ejemplos del dictamen', () => {
  it('tres días de relación con dos suspendidos: Q149.33 y no Q49.78', () => {
    const computo = vacaciones(
      entradaDeVacaciones({
        antiguedadDesde: '2027-06-28',
        historial: [recibo('2027-06-28', '2027-06-30', 14_933)],
        anotaciones: [suspendido('2027-06-29', '2')],
      }),
    );

    expect(computo.salarioUsado).toBe(14_933);
    expect(computo.calculado).toBe(1_841);
    expect(computo.parametros).toMatchObject({ diasSuspendidos: 2, diasDeLaVentana: 3 });
  });

  it('tres semanas suspendido de trece: Q129.42 y no Q99.56; los 15 días valen Q1,941.33', () => {
    const computo = vacaciones(
      entradaDeVacaciones({
        ...TRECE_SEMANAS,
        historial: sinLasTresSemanas(400_000, 496_000),
        anotaciones: TRES_SEMANAS,
      }),
    );

    expect(computo).toMatchObject({ salarioUsado: 12_942, diasDeDerecho: '15.00', calculado: 194_133 });
    expect(computo.baseDeLaVentana).toBe(896_000);
    expect(computo.parametros).toMatchObject({ diasSuspendidos: 21, diasDeLaVentana: 91 });
  });
});

describe('suspensión en la ventana de las vacaciones', () => {
  it('todo el tramo suspendido: el último salario ordinario mensual entre 30, con aviso', () => {
    const entrada = entradaDeVacaciones({
      antiguedadDesde: '2027-06-28',
      salarioPactado: SUELDO_DE_3600,
      anotaciones: [suspendido('2027-06-28', '3')],
    });

    expect(vacaciones(entrada).salarioUsado).toBe(12_000);
    expect(avisosDe(entrada)).toContain('periodo_completo_suspendido');
  });

  it('en la ventana de 12 meses, 28 días suspendidos de 365', () => {
    const entrada = entradaDeVacaciones({
      configuracion: conConfiguracion({ mesesDelPromedioDeVacaciones: 12 }),
      historial: [recibo('2026-07-01', '2027-01-03', 1_720_000), recibo('2027-02-01', '2027-06-30', 1_650_000)],
      anotaciones: [suspendido('2027-01-04', '28')],
    });

    expect(vacaciones(entrada).salarioUsado).toBe(10_139);
  });

  it('con el saldo inicial, el factor va solo sobre los recibos posteriores al corte', () => {
    const entrada = entradaDeVacaciones({
      saldoInicial: {
        ...SALDO_AL_CIERRE_DE_2026,
        fechaDeCorte: '2027-04-30',
        promedioDiarioDeVacaciones: 10_000,
      },
      historial: [recibo('2027-05-01', '2027-06-30', 470_000)],
      anotaciones: [suspendido('2027-04-05', '5'), suspendido('2027-05-03', '14')],
    });

    expect(vacaciones(entrada).salarioUsado).toBe(10_147);
    expect(vacaciones(entrada).parametros).toMatchObject({ diasSuspendidos: 14, diasDeLaVentana: 61 });
  });

  it('si todo lo posterior al corte quedó suspendido, ese tramo vale el salario ordinario', () => {
    const entrada = entradaDeVacaciones({
      salarioPactado: SUELDO_DE_3600,
      saldoInicial: {
        ...SALDO_AL_CIERRE_DE_2026,
        fechaDeCorte: '2027-05-31',
        promedioDiarioDeVacaciones: 10_000,
      },
      anotaciones: [suspendido('2027-06-01', '30')],
    });

    expect(vacaciones(entrada).salarioUsado).toBe(10_652);
  });
});

describe('suspensión con sueldo fijo y lo que no se corrige', () => {
  it('con «el promedio para todos» también se corrige', () => {
    const entrada = entradaDeVacaciones({
      ...TRECE_SEMANAS,
      salarioMensualVigente: 400_000,
      configuracion: conConfiguracion({ baseDeAguinaldoYBono14: 'promedio_para_todos' }),
      historial: sinLasTresSemanas(500_000, 500_000),
      anotaciones: TRES_SEMANAS,
    });

    expect(vacaciones(entrada)).toMatchObject({ salarioUsado: 14_444, metodo: 'promedio', salarioAlternativo: null });
  });

  it('lo extraordinario lleva el mismo factor', () => {
    const entrada = entradaDeVacaciones({
      ...TRECE_SEMANAS,
      salarioMensualVigente: 360_000,
      historial: [
        conExtras('2027-04-16', '2027-05-02', [300_000, 30_000]),
        conExtras('2027-05-24', '2027-07-15', [400_000, 40_000]),
      ],
      anotaciones: TRES_SEMANAS,
    });

    expect(vacaciones(entrada)).toMatchObject({
      salarioUsado: 13_011,
      salarioAlternativo: 11_122,
      metodo: 'salario_vigente',
    });
  });

  it('una falta o un permiso sin goce no son suspensión: no se corrigen', () => {
    const entrada = entradaDeVacaciones({ ...TRECE_SEMANAS, historial: sinLasTresSemanas(400_000, 496_000) });

    expect(vacaciones(entrada).salarioUsado).toBe(9_956);
    expect(vacaciones(entrada).parametros).not.toHaveProperty('diasSuspendidos');
  });
});
