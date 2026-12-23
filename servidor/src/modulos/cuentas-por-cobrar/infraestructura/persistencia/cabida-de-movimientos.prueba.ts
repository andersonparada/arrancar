/**
 * Prueba de integración contra PostgreSQL: la cabida de un monto evalúa solo los días en que cambia el saldo y responde
 * lo mismo que recorrer todos los días (recorrido que se conserva únicamente aquí).
 */
import { sql, type SQL } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { bdPropietario } from '../../../core/base-datos/sembrado-de-prueba.soporte.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { conAvisoDeConsultaLenta } from '../aviso-de-consulta-lenta.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { CabidaDeMovimientosDrizzle } from './cabida-de-movimientos.drizzle.js';
import {
  aplicarNota,
  ajustar,
  armar,
  cargo,
  castigar,
  chequeRechazado,
  cobrar,
  cobroAnulado,
  e,
  enLaEmpresa,
  meter,
  perdonarAlCobrar,
  recuperar,
  retener,
  unidad,
} from './cabida-de-movimientos.soporte.js';
import { documentosDeCartera as documentos } from './documentos-de-cartera.tablas.js';
import { contextoDe, limpiarEscenario } from './escenario.soporte.js';
import { desdeCuando, diasDeCambioDelCargo, estadoAlCorte, saldoSql } from './saldos.sql.js';

const HASTA = '2026-06-30';
const MANANA = '2026-07-01';
const cabida = new CabidaDeMovimientosDrizzle();

beforeAll(armar);

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const BAJAS_DE_UN_COBRO = [
  ['cheque rechazado', chequeRechazado],
  ['cobro anulado', cobroAnulado],
] as const;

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

type Caso = [string, (cargoId: string) => Promise<unknown>];

const CASOS: Caso[] = [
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
  ...BAJAS_DE_UN_COBRO.map(([nombre, baja]): Caso => [
    `diferencia perdonada al cobrar, con ${nombre} antes de registrarse`,
    (id) => perdonarAlCobrar(id, baja('2026-01-20')),
  ]),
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

  it.each(BAJAS_DE_UN_COBRO)('entre los días de cambio está la baja del cobro de un ajuste: %s', async (_, baja) => {
    const id = await cargo();
    await perdonarAlCobrar(id, baja('2026-01-20'));

    const { rows } = await enLaEmpresa(() =>
      transaccionEnCurso().execute<{ dia: string }>(
        sql`select distinct c.dia::text as dia from (${diasDeCambioDelCargo(id)}) c where c.dia is not null`,
      ),
    );

    expect(rows.map((fila) => fila.dia)).toContain('2026-01-20');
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
    // Las estadísticas que en producción mantiene autovacuum: sin ellas el plan depende de cuándo pase por las tablas.
    await bdPropietario.execute(sql`analyze cuentas_por_cobrar.ajustes_de_saldo, cuentas_por_cobrar.cobros`);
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
