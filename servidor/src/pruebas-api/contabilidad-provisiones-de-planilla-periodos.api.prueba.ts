/**
 * El cargo C2 en el día del cierre y en la planilla que lo cruza, y el saldo inicial con corte en el cierre o después
 * (`docs/modulos/diseno-planilla.md` §34, respuesta del representante del 2026-12-16, puntos 1, 4 y 6), contra la función
 * real `planilla.saldos_de_provision`.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { ProvisionadorDeLaPlanilla } from '../modulos/planilla/aplicacion/casos-uso/planillas/provisionador-de-la-planilla.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  devengarAlMes,
  lineaDePago,
  lineaDeProvision,
  nuevaPersona,
  operadorDe,
  POLITICA,
  repositorio,
  saldoInicial,
  unidad,
  type Persona,
} from './planilla-provisiones.soporte.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let operador: Operador;
const provisionador = new ProvisionadorDeLaPlanilla(repositorio);

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Períodos de provisiones',
    usuario: 'periodosprovisiones',
    modulos: ['terceros', 'planilla', 'bancos', 'contabilidad'],
  });
  operador = await operadorDe(cuenta);
});

const MESES_DEL_BONO = ['2025-07-31', '2025-08-31', '2025-09-30', '2025-10-31', '2025-11-30', '2025-12-31'].concat([
  '2026-01-31',
  '2026-02-28',
  '2026-03-31',
  '2026-04-30',
  '2026-05-31',
]);
const MESES_DEL_AGUINALDO = ['2025-12-31', '2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31'].concat(
  ['2026-06-30', '2026-07-31', '2026-08-31', '2026-09-30', '2026-10-31'],
);

const aprobar = (
  persona: Persona,
  datos: {
    fecha: string;
    periodo?: { desde: string; hasta: string };
    filas: ReturnType<typeof lineaDePago>[];
  },
) =>
  unidad.ejecutar(operador, () =>
    provisionador.paraAprobar({
      fechaDeDevengo: datos.fecha,
      ...(datos.periodo ? { periodo: datos.periodo } : {}),
      filas: datos.filas,
      politica: POLITICA,
      relacionesLiquidadas: [],
    }),
  );

const saldoDe = (
  persona: Persona,
  tipo: string,
  consulta: { al: string; cortes?: { aguinaldo: string; bono14: string } },
) =>
  unidad.ejecutar(operador, async () => {
    const saldos = await repositorio.saldos({ relacionIds: [persona.relacionId], ...consulta });
    return saldos.find((saldo) => saldo.tipo === tipo)?.saldoCentavos ?? 0;
  });

describe('el día del cierre pertenece al período que cierra', () => {
  it('el Bono 14 pagado en la planilla del 16 al 30-06 carga Q3,000 contra la provisión y no deja exceso', async () => {
    const persona = await nuevaPersona(cuenta);
    await devengarAlMes(cuenta, persona, { tipo: 'bono_14', fechas: MESES_DEL_BONO });

    const plan = await aprobar(persona, {
      fecha: '2026-06-30',
      periodo: { desde: '2026-06-16', hasta: '2026-06-30' },
      filas: [
        lineaDePago(persona, { naturaleza: 'bono_14', centavos: 300_000 }),
        lineaDeProvision(persona, { naturaleza: 'provision_bono_14', centavos: 25_000 }),
      ],
    });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 300_000, excesoCentavos: 0 });
  });

  it('el aguinaldo pagado en la planilla hasta el 30-11 también carga contra la provisión del período que cierra', async () => {
    const persona = await nuevaPersona(cuenta);
    await devengarAlMes(cuenta, persona, { tipo: 'aguinaldo', fechas: MESES_DEL_AGUINALDO });

    const plan = await aprobar(persona, {
      fecha: '2026-11-30',
      periodo: { desde: '2026-11-16', hasta: '2026-11-30' },
      filas: [
        lineaDePago(persona, { naturaleza: 'aguinaldo', centavos: 300_000 }),
        lineaDeProvision(persona, { naturaleza: 'provision_aguinaldo', centavos: 25_000 }),
      ],
    });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 300_000, excesoCentavos: 0 });
  });

  it('con «liberar al pagar» el pago de ese día libera lo que sobra del período que cierra', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, { corte: '2025-06-30', bono_14: 20_000 });
    await devengarAlMes(cuenta, persona, { tipo: 'bono_14', fechas: MESES_DEL_BONO });

    const plan = await unidad.ejecutar(operador, () =>
      provisionador.paraAprobar({
        fechaDeDevengo: '2026-06-30',
        periodo: { desde: '2026-06-16', hasta: '2026-06-30' },
        filas: [
          lineaDePago(persona, { naturaleza: 'bono_14', centavos: 300_000 }),
          lineaDeProvision(persona, { naturaleza: 'provision_bono_14', centavos: 25_000 }),
        ],
        politica: { ...POLITICA, sobranteDeProvision: 'liberar_al_pagar' },
        relacionesLiquidadas: [],
      }),
    );

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 300_000, excesoCentavos: 0 });
    expect(plan.liberaciones).toEqual([expect.objectContaining({ tipo: 'bono_14', montoCentavos: 20_000 })]);
  });
});

describe('una planilla que cruza el cierre reparte su devengo por días calendario', () => {
  it('la semana del 27-06 al 03-07 manda 4 de 7 días al período cerrado, con la fecha del cierre', async () => {
    const persona = await nuevaPersona(cuenta);
    await devengarAlMes(cuenta, persona, { tipo: 'bono_14', fechas: MESES_DEL_BONO });

    const plan = await aprobar(persona, {
      fecha: '2026-07-03',
      periodo: { desde: '2026-06-27', hasta: '2026-07-03' },
      filas: [
        lineaDePago(persona, { naturaleza: 'bono_14', centavos: 300_000 }),
        lineaDeProvision(persona, { naturaleza: 'provision_bono_14', centavos: 7_000 }),
      ],
    });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 279_000, excesoCentavos: 21_000 });
    const devengos = plan.movimientos.filter(({ clase }) => clase === 'devengo');
    expect(devengos).toEqual([
      expect.objectContaining({ montoCentavos: 4_000, fecha: '2026-06-30' }),
      expect.objectContaining({ montoCentavos: 3_000 }),
    ]);
  });

  it('guardada la planilla, el saldo del período cerrado cuenta su parte y el del nuevo, la otra', async () => {
    const persona = await nuevaPersona(cuenta);
    const planillaId = await persona.siguiente();
    const plan = await aprobar(persona, {
      fecha: '2026-07-03',
      periodo: { desde: '2026-06-27', hasta: '2026-07-03' },
      filas: [lineaDeProvision(persona, { naturaleza: 'provision_bono_14', centavos: 7_000 })],
    });

    await unidad.ejecutar(operador, () => repositorio.agregar({ planillaId, fecha: '2026-07-03' }, plan.movimientos));

    const cortes = { aguinaldo: '2025-11-30', bono14: '2026-06-30' };
    expect(await saldoDe(persona, 'bono_14', { al: '2026-07-03', cortes })).toBe(4_000);
    expect(await saldoDe(persona, 'bono_14', { al: '2026-07-03' })).toBe(7_000);
  });
});

describe('el saldo inicial con corte en el cierre o después', () => {
  it('corte el 31-12, pendiente de Q1,500 y provisión de Q250: el pago de enero carga Q1,500 y deja Q250 del período nuevo', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, { corte: '2026-12-31', aguinaldo: 25_000, pendiente: { aguinaldo: 150_000 } });
    const planillaId = await persona.siguiente();

    const plan = await aprobar(persona, {
      fecha: '2027-01-15',
      filas: [lineaDePago(persona, { naturaleza: 'aguinaldo', centavos: 150_000 })],
    });
    await unidad.ejecutar(operador, () => repositorio.agregar({ planillaId, fecha: '2027-01-15' }, plan.movimientos));

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 150_000, excesoCentavos: 0 });
    const cortes = { aguinaldo: '2026-11-30', bono14: '2026-06-30' };
    expect(await saldoDe(persona, 'aguinaldo', { al: '2027-01-15', cortes })).toBe(0);
    expect(await saldoDe(persona, 'aguinaldo', { al: '2027-01-15' })).toBe(25_000);
  });

  it('la suma de la provisión y del pendiente es lo que la apertura contable ve en la cuenta', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, { corte: '2026-12-31', aguinaldo: 25_000, pendiente: { aguinaldo: 150_000 } });

    expect(await saldoDe(persona, 'aguinaldo', { al: '2026-12-31' })).toBe(175_000);
  });

  it('el caso espejo del Bono 14 con corte el 30-06: todo es del período que cierra ese día', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, { corte: '2026-06-30', bono_14: 250_000, pendiente: { bono_14: 50_000 } });

    const plan = await aprobar(persona, {
      fecha: '2026-07-15',
      filas: [lineaDePago(persona, { naturaleza: 'bono_14', centavos: 300_000 })],
    });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 300_000, excesoCentavos: 0 });
  });

  it('un corte antes del cierre aporta todo al período en curso, pendiente incluido', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, { corte: '2026-09-30', aguinaldo: 200_000, pendiente: { aguinaldo: 50_000 } });

    const plan = await aprobar(persona, {
      fecha: '2026-12-15',
      filas: [lineaDePago(persona, { naturaleza: 'aguinaldo', centavos: 250_000 })],
    });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 250_000, excesoCentavos: 0 });
  });
});
