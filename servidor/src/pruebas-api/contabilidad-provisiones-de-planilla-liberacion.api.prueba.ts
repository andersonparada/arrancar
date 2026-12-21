/**
 * La liberación de provisiones y el bloqueo de la cadena (`docs/modulos/diseno-planilla.md` §34, respuesta del
 * representante del 2026-12-16, puntos 2, 6, 7 y 8): «liberar al pagar» por relación, la llave del IGSS que viaja con la
 * liberación, la misma cifra en el cómputo del finiquito y en el cargo, y las relaciones de la cadena bloqueadas.
 */
import { sql } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../modulos/core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { ProvisionadorDeLaPlanilla } from '../modulos/planilla/aplicacion/casos-uso/planillas/provisionador-de-la-planilla.js';
import { LectorDeHistorialDeFiniquitoDrizzle } from '../modulos/planilla/infraestructura/persistencia/lector-de-historial-de-finiquito.drizzle.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { insertarReciboVacio, semana } from './planilla-planillas.soporte.js';
import { altaDeTrabajador } from './planilla-trabajadores.soporte.js';
import {
  devengarAlMes,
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
    nombre: 'Liberación de provisiones',
    usuario: 'liberacionprovisiones',
    modulos: ['terceros', 'planilla', 'bancos', 'contabilidad'],
  });
  operador = await operadorDe(cuenta);
});

const MESES_DEL_AGUINALDO = ['2025-12-31', '2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31'].concat(
  ['2026-06-30', '2026-07-31', '2026-08-31', '2026-09-30', '2026-10-31', '2026-11-30'],
);

/** Una persona con Q3,000 del período 2025-12-01 a 2026-11-30 y Q250 de más en su saldo inicial. */
async function conSobrante(): Promise<Persona> {
  const persona = await nuevaPersona(cuenta);
  await saldoInicial(cuenta, persona, { corte: '2025-11-30', aguinaldo: 25_000 });
  await devengarAlMes(cuenta, persona, { tipo: 'aguinaldo', fechas: MESES_DEL_AGUINALDO });
  return persona;
}

describe('el sobrante del aguinaldo en una planilla ordinaria queda para el ajuste del cierre', () => {
  it('con una relación liquidada en la misma planilla, solo esa libera; las demás no (§34: liberar al pagar no se ofrece)', async () => {
    const liquidada = await nuevaPersona(cuenta);
    const otra = await conSobrante();

    const plan = await unidad.ejecutar(operador, () =>
      provisionador.paraAprobar({
        fechaDeDevengo: '2026-12-15',
        filas: [lineaDePago(otra, { naturaleza: 'aguinaldo', centavos: 300_000 })],
        politica: POLITICA,
        relacionesLiquidadas: [
          {
            trabajadorId: liquidada.trabajadorId,
            relacionId: liquidada.relacionId,
            causaDeFin: 'renuncia',
            tipoDeContrato: 'indefinido',
          },
        ],
      }),
    );

    expect(plan.liberaciones).toEqual([]);
  });

  it('con la mitad pagada en diciembre tampoco se libera nada', async () => {
    const persona = await conSobrante();

    const plan = await unidad.ejecutar(operador, () =>
      provisionador.paraAprobar({
        fechaDeDevengo: '2026-12-15',
        filas: [lineaDePago(persona, { naturaleza: 'aguinaldo', centavos: 150_000 })],
        politica: POLITICA,
        relacionesLiquidadas: [],
      }),
    );

    expect(plan.liberaciones).toEqual([]);
  });
});

describe('la liberación lleva la llave del IGSS de su devengo', () => {
  it('quien no cotiza al IGSS libera con cotizaIgss en falso, igual que su devengo', async () => {
    const persona = await conSobrante();
    const pago = { ...lineaDePago(persona, { naturaleza: 'aguinaldo', centavos: 300_000 }), cotizaIgss: false };

    const plan = await unidad.ejecutar(operador, () =>
      provisionador.paraAprobar({
        fechaDeDevengo: '2026-12-15',
        filas: [pago],
        politica: POLITICA,
        relacionesLiquidadas: [
          {
            trabajadorId: persona.trabajadorId,
            relacionId: persona.relacionId,
            causaDeFin: 'renuncia',
            tipoDeContrato: 'indefinido',
          },
        ],
      }),
    );

    expect(plan.liberaciones).toEqual([expect.objectContaining({ tipo: 'aguinaldo', cotizaIgss: false })]);
  });
});

/** Un finiquito que paga `aguinaldo` contra una provisión de Q1,000 y lo que el cómputo dice que estaba provisionado. */
async function finiquitoDe(pagoCentavos: number) {
  const persona = await nuevaPersona(cuenta);
  const planillaId = await persona.siguiente();
  await movimiento(cuenta, {
    ...{ planillaId, relacionId: persona.relacionId, tipo: 'aguinaldo' as const, clase: 'devengo' as const },
    ...{ centavos: 100_000, fecha: '2026-10-31' },
  });
  const delRecibo = await persona.siguiente();
  await insertarReciboVacio(cuenta, { escenario: persona.escenario, planillaId: delRecibo, periodo: semana(30) });
  const plan = await unidad.ejecutar(operador, () =>
    provisionador.paraAprobar({
      fechaDeDevengo: '2026-12-15',
      filas: [lineaDePago(persona, { naturaleza: 'aguinaldo', centavos: pagoCentavos })],
      politica: POLITICA,
      relacionesLiquidadas: [
        {
          trabajadorId: persona.trabajadorId,
          relacionId: persona.relacionId,
          causaDeFin: 'renuncia',
          tipoDeContrato: 'indefinido',
        },
      ],
    }),
  );
  const historial = await unidad.ejecutar(operador, () =>
    new LectorDeHistorialDeFiniquitoDrizzle().historial(delRecibo, [persona.trabajadorId]),
  );
  const provisionado = historial.get(persona.trabajadorId)?.provisionado?.aguinaldo ?? -1;
  const cargo = plan.cargos.get(0) ?? { contraProvisionCentavos: -1, excesoCentavos: -1 };
  const liberado = plan.liberaciones.find(({ tipo }) => tipo === 'aguinaldo')?.montoCentavos ?? 0;
  return { provisionado, cargo, liberado };
}

describe('el finiquito que ve el trabajador y la contabilidad dan la misma cifra', () => {
  it('con el pago mayor que lo provisionado, el cargo es el provisionado y la diferencia va al gasto', async () => {
    const { provisionado, cargo, liberado } = await finiquitoDe(130_000);

    expect(cargo.contraProvisionCentavos).toBe(provisionado);
    expect(provisionado + cargo.excesoCentavos - liberado).toBe(130_000);
  });

  it('con el pago menor que lo provisionado, se libera la diferencia y provisión + exceso − liberación es lo que la ley debe', async () => {
    const { provisionado, cargo, liberado } = await finiquitoDe(70_000);

    expect(provisionado).toBe(100_000);
    expect(cargo).toEqual({ contraProvisionCentavos: 70_000, excesoCentavos: 0 });
    expect(provisionado + cargo.excesoCentavos - liberado).toBe(70_000);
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

const bloqueosDeLaTransaccion = () =>
  transaccionEnCurso()
    .execute<{ n: number }>(
      sql`select count(*)::int as n from pg_locks where locktype = 'advisory' and pid = pg_backend_pid()`,
    )
    .then(({ rows }) => rows[0]!.n);

describe('el bloqueo alcanza a toda la cadena de antigüedad', () => {
  it('pedir una relación de la cadena bloquea también las demás, y sin cadena solo la pedida', async () => {
    const persona = await nuevaPersona(cuenta);
    const segunda = await reingresar(persona);

    const conCadena = await unidad.ejecutar(operador, async () => {
      await repositorio.saldosBloqueando({ relacionIds: [segunda], al: '2026-12-15', cadena: true });
      return bloqueosDeLaTransaccion();
    });
    const sinCadena = await unidad.ejecutar(operador, async () => {
      await repositorio.saldosBloqueando({ relacionIds: [segunda], al: '2026-12-15' });
      return bloqueosDeLaTransaccion();
    });

    expect([conCadena, sinCadena]).toEqual([2, 1]);
  });
});
