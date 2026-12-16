/**
 * El cargo a la provisión (C2) y la liberación (P-33) contra la función real `planilla.saldos_de_provision` (migración
 * 0049), con las cifras de referencia del contador (salario de Q3,000: provisión de aguinaldo de Q250 al mes).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { ProvisionadorDeLaPlanilla } from '../modulos/planilla/aplicacion/casos-uso/planillas/provisionador-de-la-planilla.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  devengosDelAnio,
  lineaDePago,
  movimiento,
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

afterAll(async () => {
  await comoPropietario(`delete from planilla.parametros_legales where fuente = 'Acuerdo de prueba'`, []);
});

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Provisiones de planilla',
    usuario: 'provisionesplanilla',
    modulos: ['terceros', 'planilla', 'bancos', 'contabilidad'],
  });
  operador = await operadorDe(cuenta);
});

const aprobar = (
  persona: Persona,
  datos: { fecha: string; pagos: [Parameters<typeof lineaDePago>[1]['naturaleza'], number][]; politica?: object },
  liquidadas: { causaDeFin: string; tipoDeContrato?: 'indefinido' | 'plazo_fijo' }[] = [],
) =>
  unidad.ejecutar(operador, () =>
    provisionador.paraAprobar({
      fechaDeDevengo: datos.fecha,
      filas: datos.pagos.map(([naturaleza, centavos]) => lineaDePago(persona, { naturaleza, centavos })),
      politica: { ...POLITICA, ...datos.politica },
      relacionesLiquidadas: liquidadas.map((liquidada) => ({
        trabajadorId: persona.trabajadorId,
        relacionId: persona.relacionId,
        tipoDeContrato: 'indefinido',
        ...liquidada,
      })),
    }),
  );

const saldosDe = (persona: Persona, al: string, opciones: { soloContables?: boolean } = {}) =>
  unidad.ejecutar(operador, async () =>
    Object.fromEntries(
      (await repositorio.saldos({ relacionIds: [persona.relacionId], al, ...opciones })).map((s) => [
        s.tipo,
        s.saldoCentavos,
      ]),
    ),
  );

describe('(c) saldo inicial de aguinaldo y el pago de diciembre después del inicio', () => {
  it('con el saldo inicial completo carga Q3,000 contra la provisión y Q0 al gasto', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, { corte: '2026-09-30', aguinaldo: 300_000 });

    const plan = await aprobar(persona, { fecha: '2026-12-15', pagos: [['aguinaldo', 300_000]] });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 300_000, excesoCentavos: 0 });
    expect(plan.movimientos).toContainEqual(expect.objectContaining({ clase: 'cargo', montoCentavos: 300_000 }));
  });

  it('con el saldo inicial corto carga Q2,750 y manda solo el exceso de Q250 al gasto', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, { corte: '2026-09-30', aguinaldo: 275_000 });

    const plan = await aprobar(persona, { fecha: '2026-12-15', pagos: [['aguinaldo', 300_000]] });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 275_000, excesoCentavos: 25_000 });
  });

  it('un saldo inicial con corte posterior a la fecha del pago aún no cuenta (`fecha_de_corte <= al`)', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, { corte: '2027-01-31', aguinaldo: 300_000 });

    expect(await saldosDe(persona, '2026-12-15')).toEqual({});
    expect((await saldosDe(persona, '2027-01-31'))['aguinaldo']).toBe(300_000);
  });
});

describe('el período cerrado y el pago completo del aguinaldo', () => {
  it('lo devengado desde el 1-12 es del período nuevo y el pago de este no lo consume', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, { corte: '2026-09-30', aguinaldo: 275_000 });
    const diciembre = await persona.siguiente();
    await movimiento(cuenta, {
      planillaId: diciembre,
      relacionId: persona.relacionId,
      tipo: 'aguinaldo',
      clase: 'devengo',
      centavos: 25_000,
      fecha: '2026-12-10',
    });

    const plan = await aprobar(persona, { fecha: '2026-12-15', pagos: [['aguinaldo', 300_000]] });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 275_000, excesoCentavos: 25_000 });
    expect((await saldosDe(persona, '2026-12-15'))['aguinaldo']).toBe(300_000);
  });

  it('con liberar_al_pagar, la mitad en diciembre no libera nada y la otra en enero tampoco deja sobrante', async () => {
    const persona = await nuevaPersona(cuenta);
    const devengos = await devengosDelAnio(cuenta, persona);
    const politica = { sobranteDeProvision: 'liberar_al_pagar' as const };

    const diciembre = await aprobar(persona, { fecha: '2026-12-15', pagos: [['aguinaldo', 150_000]], politica });
    expect(diciembre.cargos.get(0)).toEqual({ contraProvisionCentavos: 150_000, excesoCentavos: 0 });
    expect(diciembre.liberaciones).toEqual([]);

    const pagoDeDiciembre = await persona.siguiente();
    await movimiento(cuenta, {
      planillaId: pagoDeDiciembre,
      relacionId: persona.relacionId,
      tipo: 'aguinaldo',
      clase: 'cargo',
      centavos: 150_000,
      fecha: '2026-12-15',
    });
    const enero = await aprobar(persona, { fecha: '2027-01-15', pagos: [['aguinaldo', 150_000]], politica });

    expect(enero.cargos.get(0)).toEqual({ contraProvisionCentavos: 150_000, excesoCentavos: 0 });
    expect(enero.liberaciones).toEqual([]);
    expect(devengos).toBeTruthy();
  });

  it('con el pago completo y un saldo inicial de más, libera el sobrante del período cerrado', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, { corte: '2025-11-30', aguinaldo: 25_000 });
    await devengosDelAnio(cuenta, persona);

    const plan = await aprobar(persona, {
      fecha: '2026-12-15',
      pagos: [['aguinaldo', 300_000]],
      politica: { sobranteDeProvision: 'liberar_al_pagar' },
    });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 300_000, excesoCentavos: 0 });
    expect(plan.liberaciones).toEqual([expect.objectContaining({ tipo: 'aguinaldo', montoCentavos: 25_000 })]);
    expect(plan.movimientos).toContainEqual(
      expect.objectContaining({ clase: 'liberacion', tipo: 'aguinaldo', montoCentavos: 25_000, contable: true }),
    );
  });
});
