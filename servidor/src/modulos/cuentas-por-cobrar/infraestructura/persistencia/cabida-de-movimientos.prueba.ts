/**
 * Prueba de integración contra PostgreSQL: la cabida de un monto evalúa solo los días en que cambia el saldo y responde
 * lo mismo que recorrer todos los días (recorrido que se conserva únicamente aquí).
 */
import { randomUUID } from 'node:crypto';
import { sql, type SQL } from 'drizzle-orm';
import type { AnyPgTable } from 'drizzle-orm/pg-core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bd, grupoConexiones } from '../../../core/base-datos/conexion.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  transaccionEnCurso,
  UnidadDeTrabajoPostgres,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conAvisoDeConsultaLenta } from '../aviso-de-consulta-lenta.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeAbonos, aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { CabidaDeMovimientosDrizzle } from './cabida-de-movimientos.drizzle.js';
import { cobroDeCartera, documentoDeCartera, insertarCobro, insertarDocumento } from './cartera.soporte.js';
import { castigos, recuperaciones } from './castigos.tablas.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { armarEscenario, contextoDe, limpiarEscenario, type Escenario } from './escenario.soporte.js';
import { retencionesAplicadas } from './retenciones-aplicadas.tablas.js';
import { desdeCuando, diasDeCambioDelCargo, estadoAlCorte, saldoSql } from './saldos.sql.js';

const HASTA = '2026-06-30';
const MANANA = '2026-07-01';
const unidad = new UnidadDeTrabajoPostgres(bd);
const cabida = new CabidaDeMovimientosDrizzle();
let e: Escenario;
let numeroDeCastigo = 100;

beforeAll(async () => {
  e = await armarEscenario('cabidademovimientos');
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const enLaEmpresa = <T>(trabajo: () => Promise<T>) => unidad.ejecutar(contextoDe(e, e.usuarioA), trabajo);
const meter = (tabla: AnyPgTable, valores: object | object[]) =>
  enLaEmpresa(async () => {
    const filas = await transaccionEnCurso()
      .insert(tabla)
      .values(valores as never)
      .returning();
    return filas as { id: string }[];
  });
const marca = (dia: string) => new Date(`${dia}T18:00:00Z`);
const anulado = (dia: string) => ({
  ...{ estado: 'anulado' as const, anuladoEn: marca(dia) },
  ...{ anuladoPor: e.usuarioA, motivoDeAnulacion: 'Prueba' },
});

async function cargo(fechaEmision = '2026-01-05'): Promise<string> {
  const valores = documentoDeCartera(e, { fechaEmision, total: '1000.00', saldoAlInicio: '1000.00' });
  return (await insertarDocumento(e, valores))[0]!.id;
}

const comun = (cargoId: string, monto: string, fecha: string) => ({
  ...{ empresaId: e.empresaId, clienteId: e.clienteId, cargoId, monto, fecha },
});

interface Baja {
  cobro?: Record<string, unknown>;
  /** El día en que se desactivó la aplicación; sin él, sigue vigente. */
  desactivada?: string;
}

async function cobrar(cargoId: string, [monto, fecha]: [string, string], { cobro, desactivada }: Baja = {}) {
  const [creado] = await insertarCobro(e, cobroDeCartera(e, { fecha, monto, ...cobro }));
  const baja = desactivada ? { vigente: false, actualizadoEn: marca(desactivada) } : {};
  await meter(aplicacionesDeCobros, { ...comun(cargoId, monto, fecha), cobroId: creado!.id, ...baja });
  return creado!.id;
}

const cobroAnulado = (fecha: string) => ({
  ...{ estado: 'anulado', fechaDeAnulacion: fecha, anuladoEn: marca('2026-06-01') },
  ...{ anuladoPor: e.usuarioA, motivoDeAnulacion: 'Prueba' },
});
const chequeRechazado = (fecha: string) => ({
  ...{ estado: 'rechazado', fechaDeRechazo: fecha, rechazadoEn: marca('2026-06-01') },
  ...{ rechazadoPor: e.usuarioA, motivoDeRechazo: 'Sin fondos' },
});

async function aplicarNota(cargoId: string, [monto, fecha]: [string, string], quitada?: string) {
  const valores = documentoDeCartera(e, {
    ...{ clase: 'abono', tipo: 'nota_de_credito', vencimiento: null, fechaEmision: fecha },
    ...{ total: monto, saldoAlInicio: null },
  });
  const [abono] = await insertarDocumento(e, valores);
  const baja = quitada ? { vigente: false, actualizadoEn: marca(quitada) } : {};
  await meter(aplicacionesDeAbonos, { ...comun(cargoId, monto, fecha), abonoId: abono!.id, ...baja });
}

async function retener(cargoId: string, [monto, fecha]: [string, string], anuladaEl?: string) {
  const cobro = anuladaEl ? cobroAnulado(anuladaEl) : {};
  const [creado] = await insertarCobro(e, cobroDeCartera(e, { fecha, monto, ...cobro }));
  const baja = anuladaEl ? { vigente: false, actualizadoEn: marca('2026-06-01') } : {};
  const retencion = { ...comun(cargoId, monto, fecha), fecha: undefined, retencionRecibidaId: randomUUID() };
  await meter(retencionesAplicadas, { ...retencion, cobroId: creado!.id, ...baja });
}

const ajustar = (cargoId: string, [monto, fecha]: [string, string], anuladoEl?: string) =>
  meter(ajustesDeSaldo, {
    ...{ empresaId: e.empresaId, clienteId: e.clienteId, documentoId: cargoId, monto, fecha },
    ...{ causa: 'baja_de_abono', motivo: 'Prueba' },
    ...(anuladoEl ? anulado(anuladoEl) : {}),
  });

async function castigar(cargoId: string, [monto, fecha]: [string, string], anuladoEl?: string): Promise<string> {
  const [castigo] = await meter(castigos, {
    ...{ ...comun(cargoId, monto, fecha), numero: (numeroDeCastigo += 1), anioDeNumero: 0 },
    ...{ causa: 'otra', motivo: 'm', respaldo: 'r', regimenIsrDeLaEmpresa: 'utilidades' },
    ...(anuladoEl ? anulado(anuladoEl) : {}),
  });
  return castigo!.id;
}

const recuperar = (castigoId: string, [monto, fecha]: [string, string], anuladaEl?: string) =>
  meter(recuperaciones, {
    ...{ empresaId: e.empresaId, castigoId, fecha, monto, motivo: 'Pagó' },
    ...(anuladaEl ? anulado(anuladaEl) : {}),
  });

/** El recorrido día por día que reemplazó la cabida: la referencia. */
async function porDias(consulta: (dia: SQL) => SQL): Promise<string | null> {
  const { rows } = await transaccionEnCurso().execute<{ dia: string | null }>(consulta(sql.raw('t.dia')));
  return rows[0]?.dia ?? null;
}

const dias = (desde: SQL): SQL =>
  sql`cross join lateral (select g::date as dia from generate_series(${desde}, ${HASTA}::date, interval '1 day') g) t`;

const cargoPorDias = (cargoId: string, centavos: number) =>
  porDias(
    (dia) => sql`select (max(t.dia) + 1)::text as dia from ${documentos} ${dias(desdeCuando)}
      where ${documentos.id} = ${cargoId} and ${saldoSql(dia)} < ${deCentavos(centavos)}::numeric`,
  );

const castigoPorDias = (castigoId: string, centavos: number) =>
  porDias(
    (dia) => sql`select (max(t.dia) + 1)::text as dia from cuentas_por_cobrar.castigos k ${dias(sql`k.fecha`)}
      where k.id = ${castigoId} and coalesce((select sum(a.monto) from cuentas_por_cobrar.recuperaciones a
        where a.castigo_id = k.id and ${estadoAlCorte('a', dia)}), 0) + ${deCentavos(centavos)}::numeric > k.monto`,
  );

const MONTOS = [1, 10_000, 30_000, 50_000, 70_000, 90_000, 100_000, 100_001];

async function igualQuePorDias(cargoId: string) {
  await enLaEmpresa(async () => {
    for (const monto of MONTOS) {
      expect(await cabida.enElCargo(cargoId, monto, HASTA), `${monto}`).toBe(await cargoPorDias(cargoId, monto));
    }
  });
}

const CASOS: [string, (cargoId: string) => Promise<unknown>][] = [
  ['sin movimientos', async () => undefined],
  [
    'cobro anulado, también el mismo día, y cheque rechazado',
    async (id) => {
      await cobrar(id, ['400.00', '2026-01-10'], { cobro: cobroAnulado('2026-02-01'), desactivada: '2026-06-01' });
      await cobrar(id, ['500.00', '2026-02-10'], { cobro: cobroAnulado('2026-02-10'), desactivada: '2026-06-01' });
      await cobrar(id, ['900.00', '2026-03-10'], { cobro: chequeRechazado('2026-03-20'), desactivada: '2026-06-02' });
      await cobrar(id, ['200.00', '2026-04-10']);
    },
  ],
  [
    'nota quitada y retención, vigente y anulada',
    async (id) => {
      await aplicarNota(id, ['1000.00', '2026-01-15'], '2026-02-15');
      await aplicarNota(id, ['100.00', '2026-03-01']);
      await retener(id, ['850.00', '2026-03-05'], '2026-04-05');
      await retener(id, ['50.00', '2026-05-05']);
    },
  ],
  [
    'ajustes y castigos con recuperaciones, parciales y totales',
    async (id) => {
      await ajustar(id, ['700.00', '2026-01-10'], '2026-01-20');
      await ajustar(id, ['100.00', '2026-02-01']);
      const total = await castigar(id, ['900.00', '2026-02-02'], '2026-05-01');
      await recuperar(total, ['900.00', '2026-03-01'], '2026-04-01');
      await recuperar(total, ['200.00', '2026-04-15']);
      await castigar(id, ['300.00', '2026-05-10']);
    },
  ],
  [
    'varios movimientos en un día',
    async (id) => {
      await cobrar(id, ['1000.00', '2026-02-01'], { desactivada: '2026-03-01' });
      await ajustar(id, ['600.00', '2026-03-01']);
      await aplicarNota(id, ['400.00', '2026-03-01'], '2026-04-01');
      await castigar(id, ['400.00', '2026-04-01']);
    },
  ],
];

describe('la cabida en el cargo', () => {
  it.each(CASOS)('responde lo mismo que recorrer todos los días: %s', async (_caso, sembrar) => {
    const id = await cargo();
    await sembrar(id);
    await igualQuePorDias(id);
  });

  it('castigado entero el 10 de enero y reabierto el 1 de marzo, cabe desde el 1 de marzo', async () => {
    const id = await cargo();
    await castigar(id, ['1000.00', '2026-01-10'], '2026-03-01');

    expect(await enLaEmpresa(() => cabida.enElCargo(id, 100_000, HASTA))).toBe('2026-03-01');
  });

  it('con la emisión en el año 1 el resultado es el correcto y solo se evalúan los días con movimientos', async () => {
    const id = await cargo('0001-01-01');
    await castigar(id, ['1000.00', '2026-01-10'], '2026-03-01');

    await enLaEmpresa(async () => {
      expect(await cabida.enElCargo(id, 100_000, HASTA)).toBe('2026-03-01');
      expect(await cabida.enElCargo(id, 100_001, HASTA)).toBe(MANANA);
      const { rows } = await transaccionEnCurso().execute<{ total: number }>(
        sql`select count(distinct c.dia)::int as total from (${diasDeCambioDelCargo(id)}) c`,
      );
      expect(rows[0]!.total).toBe(3);
    });
  });

  it('con unos mil movimientos termina dentro del tiempo de una consulta', async () => {
    const id = await cargo('2023-01-01');
    const filas = Array.from({ length: 1000 }, (_, i) => ({
      ...{ empresaId: e.empresaId, clienteId: e.clienteId, documentoId: id, monto: '0.50' },
      ...{ fecha: new Date(Date.UTC(2023, 0, 2 + i)).toISOString().slice(0, 10) },
      ...{ causa: 'baja_de_abono', motivo: 'Prueba' },
    }));
    await meter(ajustesDeSaldo, filas);
    const consultas = conAvisoDeConsultaLenta(unidad);

    const desde = await consultas.consultar(contextoDe(e, e.usuarioA), () => cabida.enElCargo(id, 60_000, HASTA));

    expect(desde).toBe(MANANA);
  });
});

describe('la cabida en lo que falta por recuperar de un castigo', () => {
  it.each([
    ['2026-01-10', ['2026-02-01', '2026-03-01']],
    ['0001-01-05', ['0001-02-01', '2026-03-01']],
  ])('castigo del %s con recuperaciones anuladas: igual que por días', async (fecha, [primera, segunda]) => {
    const castigoId = await castigar(await cargo('0001-01-01'), ['1000.00', fecha]);
    await recuperar(castigoId, ['1000.00', primera!], '2026-04-01');
    await recuperar(castigoId, ['400.00', segunda!]);

    await enLaEmpresa(async () => {
      for (const monto of [1, 60_000, 60_001, 100_000, 100_001]) {
        const desde = await cabida.enElCastigo(castigoId, monto, HASTA);
        if (fecha > '2000') expect(desde, `${monto}`).toBe(await castigoPorDias(castigoId, monto));
        if (monto === 60_000) expect(desde).toBe('2026-04-01');
        if (monto === 100_001) expect(desde).toBe(MANANA);
      }
    });
  });
});

describe('la consulta cancelada por tiempo', () => {
  it('sale como error esperado y sin texto de PostgreSQL', async () => {
    const lenta = () => transaccionEnCurso().execute(sql`select pg_sleep(3)`);

    const fallo = conAvisoDeConsultaLenta(unidad).consultar(contextoDe(e, e.usuarioA), lenta);

    await expect(fallo).rejects.toMatchObject({
      codigo: 'consulta_demasiado_lenta',
      message: 'La consulta tardó demasiado. Intente de nuevo.',
    });
  });
});
