/**
 * Lo que el finiquito hace con las provisiones: la indemnización según la causa del fin, la cadena de antigüedad, la
 * anulación posterior al aguinaldo y el registro apagado, contra la función real `planilla.saldos_de_provision`.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { ProvisionadorDeLaPlanilla } from '../modulos/planilla/aplicacion/casos-uso/planillas/provisionador-de-la-planilla.js';
import { LectorDeHistorialDeFiniquitoDrizzle } from '../modulos/planilla/infraestructura/persistencia/lector-de-historial-de-finiquito.drizzle.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { insertarReciboVacio, semana } from './planilla-planillas.soporte.js';
import { altaDeTrabajador } from './planilla-trabajadores.soporte.js';
import {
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

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Terminación y provisiones',
    usuario: 'terminacionprovisiones',
    modulos: ['terceros', 'planilla', 'bancos', 'contabilidad'],
  });
  operador = await operadorDe(cuenta);
});

const TODAS = { corte: '2026-06-30', aguinaldo: 100_000, bono_14: 50_000, vacaciones: 30_000, indemnizacion: 80_000 };

const finiquito = (
  persona: Persona,
  datos: {
    causaDeFin: string;
    tipoDeContrato?: 'indefinido' | 'plazo_fijo';
    pagos?: [string, number][];
    politica?: object;
  },
) =>
  unidad.ejecutar(operador, () =>
    provisionador.paraAprobar({
      fechaDeDevengo: '2026-12-15',
      filas: [...(datos.pagos ?? []), ['bonificacion_voluntaria', 100]].map(([naturaleza, centavos]) =>
        lineaDePago(persona, { naturaleza: naturaleza as never, centavos: centavos as number }),
      ),
      politica: { ...POLITICA, ...datos.politica },
      relacionesLiquidadas: [
        {
          trabajadorId: persona.trabajadorId,
          relacionId: persona.relacionId,
          causaDeFin: datos.causaDeFin,
          tipoDeContrato: datos.tipoDeContrato ?? 'indefinido',
        },
      ],
    }),
  );

const tiposLiberados = (plan: Awaited<ReturnType<typeof finiquito>>) =>
  plan.liberaciones.map(({ tipo }) => tipo).sort();

describe('la indemnización en el finiquito según la causa del fin', () => {
  it('la renuncia libera las cuatro provisiones', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, TODAS);

    const plan = await finiquito(persona, { causaDeFin: 'renuncia' });

    expect(tiposLiberados(plan)).toEqual(['aguinaldo', 'bono_14', 'indemnizacion', 'vacaciones']);
  });

  it('el despido sin causa retiene la indemnización y libera lo demás', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, TODAS);

    const plan = await finiquito(persona, { causaDeFin: 'despido_injustificado' });

    expect(tiposLiberados(plan)).toEqual(['aguinaldo', 'bono_14', 'vacaciones']);
  });

  it('el fin de un plazo fijo que no forma cadena libera la indemnización', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, TODAS);

    const plan = await finiquito(persona, { causaDeFin: 'fin_de_plazo_u_obra', tipoDeContrato: 'plazo_fijo' });

    expect(tiposLiberados(plan)).toContain('indemnizacion');
  });

  it('si la misma planilla paga la indemnización, la carga y libera solo el sobrante', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, TODAS);

    const plan = await finiquito(persona, { causaDeFin: 'despido_injustificado', pagos: [['indemnizacion', 50_000]] });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 50_000, excesoCentavos: 0 });
    expect(plan.liberaciones).toContainEqual(expect.objectContaining({ tipo: 'indemnizacion', montoCentavos: 30_000 }));
  });

  it('la empresa que indemniza siempre no libera nunca la indemnización, ni con renuncia', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, TODAS);

    const plan = await finiquito(persona, {
      causaDeFin: 'renuncia',
      politica: { indemnizacionEnTodaTerminacion: true },
    });

    expect(tiposLiberados(plan)).not.toContain('indemnizacion');
  });
});

describe('registrar_provisiones en falso', () => {
  it('no emite ningún cargo ni liberación contable: todo va al gasto y Planilla guarda sus movimientos aparte', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, TODAS);

    const plan = await finiquito(persona, {
      causaDeFin: 'renuncia',
      pagos: [['aguinaldo', 60_000]],
      politica: { registrarProvisiones: false },
    });

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 0, excesoCentavos: 60_000 });
    expect(plan.liberaciones).toEqual([]);
    expect(plan.movimientos.length).toBeGreaterThan(0);
    expect(plan.movimientos.every(({ contable }) => !contable)).toBe(true);
    expect(plan.movimientos).toContainEqual(expect.objectContaining({ clase: 'cargo', montoCentavos: 60_000 }));
  });

  it('el saldo contable no cuenta los movimientos que Contabilidad no registró', async () => {
    const persona = await nuevaPersona(cuenta);
    const planillaId = await persona.siguiente();
    const base = { planillaId, relacionId: persona.relacionId, tipo: 'vacaciones' as const, clase: 'devengo' as const };
    await movimiento(cuenta, { ...base, centavos: 10_000, fecha: '2026-05-31' });
    await movimiento(cuenta, { ...base, centavos: 7_000, fecha: '2026-06-30', contable: false });

    const todos = await unidad.ejecutar(operador, () => repositorio.saldosDeLaEmpresa('2026-12-31'));
    const contables = await unidad.ejecutar(operador, () =>
      repositorio.saldosDeLaEmpresa('2026-12-31', { soloContables: true }),
    );

    const de = (filas: typeof todos) => filas.find((fila) => fila.relacionId === persona.relacionId)?.saldoCentavos;
    expect([de(todos), de(contables)]).toEqual([17_000, 10_000]);
  });
});

const PAGO_DE_DICIEMBRE = (persona: Persona, centavos: number) => ({
  fechaDeDevengo: '2026-12-15',
  filas: [lineaDePago(persona, { naturaleza: 'aguinaldo', centavos })],
  politica: POLITICA,
  relacionesLiquidadas: [],
});

const aguinaldoDe = (persona: Persona, al: string) =>
  unidad.ejecutar(operador, async () => {
    const saldos = await repositorio.saldos({ relacionIds: [persona.relacionId], al });
    return saldos.find(({ tipo }) => tipo === 'aguinaldo')?.saldoCentavos ?? 0;
  });

describe('anular después de pagar', () => {
  it('la anulación de noviembre después del aguinaldo deja la provisión deudora en Q250 y no bloquea', async () => {
    const persona = await nuevaPersona(cuenta);
    await saldoInicial(cuenta, persona, { corte: '2025-11-30', aguinaldo: 275_000 });
    const noviembre = await persona.siguiente();
    const base = { planillaId: noviembre, relacionId: persona.relacionId, tipo: 'aguinaldo' as const };
    await movimiento(cuenta, { ...base, clase: 'devengo', centavos: 25_000, fecha: '2026-11-30' });
    const diciembre = await persona.siguiente();
    const plan = await unidad.ejecutar(operador, async () => {
      const calculado = await provisionador.paraAprobar(PAGO_DE_DICIEMBRE(persona, 300_000));
      await repositorio.agregar({ planillaId: diciembre, fecha: '2026-12-15' }, calculado.movimientos);
      return calculado;
    });
    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 300_000, excesoCentavos: 0 });

    await unidad.ejecutar(operador, () => repositorio.reversar(noviembre));

    expect(await aguinaldoDe(persona, '2026-12-31')).toBe(-25_000);
    const otro = await unidad.ejecutar(operador, () => provisionador.paraAprobar(PAGO_DE_DICIEMBRE(persona, 10_000)));
    expect(otro.cargos.get(0)).toEqual({ contraProvisionCentavos: 0, excesoCentavos: 10_000 });
  });

  it('la reversa invierte el signo de cada clase y conserva la fecha del original', async () => {
    const persona = await nuevaPersona(cuenta);
    const planillaId = await persona.siguiente();
    const base = { planillaId, relacionId: persona.relacionId, tipo: 'vacaciones' as const };
    await movimiento(cuenta, { ...base, clase: 'devengo', centavos: 40_000, fecha: '2026-03-31' });
    await movimiento(cuenta, { ...base, clase: 'cargo', centavos: 15_000, fecha: '2026-03-31' });
    expect(await saldosDeVacaciones(persona)).toBe(25_000);

    await unidad.ejecutar(operador, () => repositorio.reversar(planillaId));

    expect(await saldosDeVacaciones(persona)).toBe(0);
    const [{ n }] = (await comoPropietario<{ n: string }>(
      `select count(*) as n from planilla.movimientos_de_provision where planilla_id = $1 and reversa and fecha = '2026-03-31'`,
      [planillaId],
    )) as [{ n: string }];
    expect(Number(n)).toBe(2);
  });
});

const saldosDeVacaciones = (persona: Persona) =>
  unidad.ejecutar(operador, async () => {
    const saldos = await repositorio.saldos({ relacionIds: [persona.relacionId], al: '2026-12-31' });
    return saldos.find(({ tipo }) => tipo === 'vacaciones')?.saldoCentavos ?? 0;
  });

describe('la cadena de antigüedad', () => {
  it('el cargo usa el saldo de toda la cadena y es el mismo provisionado del cómputo del finiquito', async () => {
    const persona = await nuevaPersona(cuenta);
    const segunda = await reingresar(persona);
    const planillaId = await persona.siguiente();
    const devengo = { planillaId, tipo: 'aguinaldo' as const, clase: 'devengo' as const };
    await movimiento(cuenta, { ...devengo, relacionId: persona.relacionId, centavos: 100_000, fecha: '2026-04-30' });
    await movimiento(cuenta, { ...devengo, relacionId: segunda, centavos: 50_000, fecha: '2026-10-31' });
    const delRecibo = await persona.siguiente();
    await insertarReciboVacio(cuenta, {
      escenario: { ...persona.escenario, relacionId: segunda },
      planillaId: delRecibo,
      periodo: semana(30),
    });

    const plan = await unidad.ejecutar(operador, () =>
      provisionador.paraAprobar({
        ...PAGO_DE_DICIEMBRE({ ...persona, relacionId: segunda }, 150_000),
        relacionesLiquidadas: [],
      }),
    );
    const historial = await unidad.ejecutar(operador, () =>
      new LectorDeHistorialDeFiniquitoDrizzle().historial(delRecibo, [persona.trabajadorId]),
    );

    expect(plan.cargos.get(0)).toEqual({ contraProvisionCentavos: 150_000, excesoCentavos: 0 });
    expect(historial.get(persona.trabajadorId)?.provisionado?.aguinaldo).toBe(150_000);
  });
});

/** La segunda relación de la persona, con la misma antigüedad que la primera (no cortó la antigüedad). */
async function reingresar(persona: Persona): Promise<string> {
  const ruta = `/api/planilla/trabajadores/${persona.trabajadorId}`;
  const alta = altaDeTrabajador(persona.escenario);
  await cuenta.propietario.post(`${ruta}/terminar`, {
    confirmoSinInamovilidad: true,
    fechaDeFin: '2026-04-30',
    causaDeFin: 'renuncia',
    confirmoRenunciaEscritaYVoluntaria: true,
  });
  const respuesta = await cuenta.propietario.post(`${ruta}/relaciones`, {
    relacion: { ...alta.relacion, fechaDeInicio: '2026-06-01', fechaDeFinEstimada: '2026-12-31' },
    condicion: alta.condicion,
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const [fila] = await comoPropietario<{ id: string }>(
    `update planilla.relaciones_laborales r set antiguedad_desde = p.antiguedad_desde
       from planilla.relaciones_laborales p
      where p.id = $1::uuid and r.trabajador_id = p.trabajador_id and r.id <> p.id returning r.id`,
    [persona.relacionId],
  );
  return fila!.id;
}

describe('el bloqueo por relación', () => {
  it('quien calcula el cargo espera a que la otra transacción termine con la misma relación', async () => {
    const persona = await nuevaPersona(cuenta);
    const orden: string[] = [];
    let lista!: () => void;
    const tomoElBloqueo = new Promise<void>((resolver) => (lista = resolver));
    const primera = unidad.ejecutar(operador, async () => {
      await repositorio.saldosBloqueando({ relacionIds: [persona.relacionId], al: '2026-12-15' });
      lista();
      await new Promise((resolver) => setTimeout(resolver, 400));
      orden.push('primera termina');
    });
    await tomoElBloqueo;

    const segunda = unidad.ejecutar(operador, async () => {
      await repositorio.saldosBloqueando({ relacionIds: [persona.relacionId], al: '2026-12-15' });
      orden.push('segunda toma el bloqueo');
    });
    await Promise.all([primera, segunda]);

    expect(orden).toEqual(['primera termina', 'segunda toma el bloqueo']);
  });
});
