/** Los casos del dictamen laboral de PL-20 que tocan el motor del promedio (PL-20a). */
import { describe, expect, it } from 'vitest';
import { cuentaDelComputo } from '../../../aplicacion/prestacion-anual/cuenta-de-la-prestacion.js';
import { suspensionDeLaFoto } from './suspension-de-la-foto.js';
import {
  avisosDe,
  bono14,
  entradaDePrueba,
  pagado,
  recibo,
  SALDO_AL_CIERRE_DE_2026,
  semanas,
  suspendido,
} from './suspension-en-el-promedio.soporte.js';

const SEMANA_DE_JORNAL = 88_452;

describe('casos de referencia de PL-20', () => {
  it('1: jornalero desde el 4 de enero, Q1,874.34', () => {
    const entrada = entradaDePrueba({
      antiguedadDesde: '2027-01-04',
      historial: semanas('2027-01-04', 26, SEMANA_DE_JORNAL),
    });

    expect(bono14(entrada).calculado).toBe(187_434);
  });

  it('2: con corte al 31 de diciembre, lo del saldo más lo de 2027 da Q3,733.82; con Q500 pagados, Q3,233.82', () => {
    const historial = [recibo('2027-01-01', '2027-06-30', 2_287_116)];
    const sin = entradaDePrueba({ historial, saldoInicial: SALDO_AL_CIERRE_DE_2026 });
    const con = entradaDePrueba({
      historial,
      saldoInicial: { ...SALDO_AL_CIERRE_DE_2026, bono14PagadoDelPeriodo: 50_000 },
    });

    expect(bono14(sin).monto).toBe(373_382);
    expect(bono14(con).monto).toBe(323_382);
  });

  it('la semana que cruza el corte se cuenta una sola vez: del 28 al 31 ya están en el saldo', () => {
    const entrada = entradaDePrueba({
      historial: [recibo('2026-12-28', '2027-01-03', 70_000)],
      saldoInicial: { ...SALDO_AL_CIERRE_DE_2026, ordinarioDesdeJul: 100_000 },
    });

    expect(bono14(entrada).baseDeLaVentana).toBe(130_000);
  });

  it('3: a sueldo fijo con «el mayor», la suspensión no baja el Bono 14: Q4,600.00', () => {
    const entrada = entradaDePrueba({
      salarioMensualVigente: 460_000,
      salariosPorFecha: [
        { desde: '2025-01-06', salarioMensual: 400_000 },
        { desde: '2027-01-01', salarioMensual: 460_000 },
      ],
      historial: [recibo('2026-07-01', '2026-12-31', 2_400_000), recibo('2027-01-01', '2027-06-30', 2_760_000)],
      anotaciones: [suspendido('2027-02-01', '60')],
    });

    expect(bono14(entrada).calculado).toBe(460_000);
    expect(bono14(entrada).parametros).not.toHaveProperty('diasSuspendidos');
  });

  it('4: destajo con 84 días de maternidad, Q3,650.00 y no Q2,810.00', () => {
    const entrada = entradaDePrueba({
      salarioPactado: null,
      historial: [recibo('2026-07-01', '2027-06-30', 3_372_000)],
      anotaciones: [suspendido('2027-01-01', '84'), pagado('2027-03-26')],
    });

    expect(bono14(entrada).calculado).toBe(365_000);
    expect(bono14(entrada).parametros['diasSuspendidos']).toBe(84);
  });
});

/** Caso 5: dos temporadas, del 4 de enero al 31 de marzo y desde el 3 de mayo, en la misma cadena. */
const CADENA = [
  { relacionId: 'primera', desde: '2027-01-04', hasta: '2027-03-31' },
  { relacionId: 'segunda', desde: '2027-05-03', hasta: null },
];
const DOS_TEMPORADAS = [recibo('2027-01-04', '2027-03-31', 1_099_332), recibo('2027-05-03', '2027-06-30', 745_524)];
const yaPagado = (monto: number) => [{ prestacion: 'bono_14' as const, periodo: '2026-07-01', monto }];

describe('casos de referencia en cadena y después de pagar', () => {
  it('5: a jornal, Q621.27 en la segunda temporada', () => {
    const entrada = entradaDePrueba({
      antiguedadDesde: '2027-01-04',
      cadena: CADENA,
      historial: DOS_TEMPORADAS,
      pagos: yaPagado(91_611),
    });

    expect(bono14(entrada).monto).toBe(62_127);
  });

  it('5: a sueldo de Q4,000 el hueco no se paga: Q646.58', () => {
    const entrada = entradaDePrueba({
      antiguedadDesde: '2027-01-04',
      cadena: CADENA,
      salarioMensualVigente: 400_000,
      pagos: yaPagado(95_342),
    });

    expect(bono14(entrada)).toMatchObject({ diasComputados: '146.00', monto: 64_658 });
  });

  it('6: con Q4,600 ya pagados y fin el 10 de julio, Q0.00 del anterior y Q126.03 del nuevo', () => {
    const entrada = entradaDePrueba({
      fechaDeFin: '2027-07-10',
      salarioMensualVigente: 460_000,
      historial: [recibo('2026-07-01', '2027-07-10', 5_000_000)],
      pagos: yaPagado(460_000),
    });

    expect(bono14(entrada).monto).toBe(0);
    expect(bono14(entrada, '2027-07-01').monto).toBe(12_603);
  });
});

describe('suspensión en el promedio', () => {
  it('suspendido todo el tiempo: el último salario mensual por el factor del período (Q315.90) y un aviso', () => {
    const entrada = entradaDePrueba({
      antiguedadDesde: '2027-06-01',
      anotaciones: [suspendido('2027-06-01', '30')],
    });

    expect(bono14(entrada).calculado).toBe(31_590);
    expect(avisosDe(entrada)).toContain('periodo_completo_suspendido');
  });

  it('avisa si el período usa el saldo y nadie declaró los días suspendidos; con cero, no', () => {
    const con = (diasSuspendidosDesdeJul: string | null) =>
      entradaDePrueba({ saldoInicial: { ...SALDO_AL_CIERRE_DE_2026, diasSuspendidosDesdeJul } });

    expect(avisosDe(con(null))).toContain('dias_suspendidos_sin_declarar');
    expect(avisosDe(con('0.00'))).not.toContain('dias_suspendidos_sin_declarar');
  });

  it('los días declarados en el saldo se suman a los anotados después del corte', () => {
    const entrada = entradaDePrueba({
      historial: [recibo('2027-01-01', '2027-06-30', 2_287_116)],
      saldoInicial: { ...SALDO_AL_CIERRE_DE_2026, diasSuspendidosDesdeJul: '30.00' },
      anotaciones: [suspendido('2026-12-01', '10'), suspendido('2027-03-01', '7')],
    });

    expect(bono14(entrada).parametros['diasSuspendidos']).toBe(37);
  });

  it('un saldo guardado con decimales no hace fallar el cálculo: cuenta el día completo', () => {
    const entrada = entradaDePrueba({
      historial: [recibo('2027-01-01', '2027-06-30', 2_287_116)],
      saldoInicial: { ...SALDO_AL_CIERRE_DE_2026, diasSuspendidosDesdeJul: '30.50' },
    });

    expect(bono14(entrada).parametros['diasSuspendidos']).toBe(31);
  });

  it.each([
    ['max_vigente_o_promedio' as const, '60 (no bajan este pago)'],
    ['promedio_para_todos' as const, '60 (no se corrigió el promedio por ellos)'],
  ])('a sueldo fijo (%s) la cuenta dice los días que estuvo suspendido', (regla, texto) => {
    const entrada = entradaDePrueba({
      salarioMensualVigente: 460_000,
      configuracion: { ...entradaDePrueba().configuracion, baseDeAguinaldoYBono14: regla },
      historial: [recibo('2026-07-01', '2027-06-30', 4_800_000)],
      anotaciones: [suspendido('2027-02-01', '60')],
    });

    const cuenta = cuentaDelComputo(bono14(entrada), { verMontos: false });

    expect(cuenta).toContainEqual(expect.objectContaining({ rotulo: 'Días suspendidos', texto }));
  });

  it.each([
    [null, 'Sin declarar'],
    ['0.00', 'Ninguno'],
  ])('a sueldo fijo con saldo que declaró %s días, la cuenta dice «%s»', (diasSuspendidosDesdeJul, texto) => {
    const entrada = entradaDePrueba({
      salarioMensualVigente: 460_000,
      saldoInicial: { ...SALDO_AL_CIERRE_DE_2026, diasSuspendidosDesdeJul },
    });

    const cuenta = cuentaDelComputo(bono14(entrada), { verMontos: false });

    expect(cuenta).toContainEqual(expect.objectContaining({ rotulo: 'Días suspendidos', texto }));
  });

  it('de una foto sin los días solo se sabe lo que guardó', () => {
    expect(suspensionDeLaFoto('salario_vigente', {}).suspendidosDelPeriodo).toBeNull();
    expect(suspensionDeLaFoto('promedio', { diasSuspendidosSinCorregir: 7 }).suspendidosDelPeriodo).toBe(7);
    expect(suspensionDeLaFoto('doceava', {}).suspendidosDelPeriodo).toBe(0);
  });

  it('a sueldo fijo con el promedio para todos, no corrige: avisa', () => {
    const entrada = entradaDePrueba({
      salarioMensualVigente: 400_000,
      configuracion: { ...entradaDePrueba().configuracion, baseDeAguinaldoYBono14: 'promedio_para_todos' },
      historial: [recibo('2026-07-01', '2027-06-30', 4_800_000)],
      anotaciones: [suspendido('2027-03-01', '7')],
    });

    expect(bono14(entrada).calculado).toBe(400_000);
    expect(avisosDe(entrada)).toContain('suspension_con_promedio_de_sueldo');
  });
});
