/**
 * CU-10 (octava revisión): la marca «Cosecha sin parcela», qué ciclos salen en la rentabilidad, el deterioro del
 * período y los totales de la rentabilidad por parcela, que cuadran con la del ciclo.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_CICLOS } from './soporte/escenario-de-ciclos.js';
import {
  armarEscenarioDeMargen,
  cerrar,
  cosechar,
  gastar,
  nuevoCaso,
  reabrir,
  rentabilidad,
  vender,
  type CasoDeMargen,
  type EscenarioDeMargen,
  type PeriodoLeido,
} from './soporte/escenario-de-margen-tras-cierre.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let x: EscenarioDeMargen;
const PRODUCTO = [{ papel: 'principal' as const, precio: '100.00' }];
const AL_ANIO_SIGUIENTE = { desde: '2027-01-01', hasta: '2027-12-31' };

async function porParcela(caso: CasoDeMargen, pedido: PeriodoLeido = {}) {
  const reportado = await rentabilidad(x, pedido);
  return reportado.secciones.find((s) => s.clave === 'por-parcela')!.filas.filter((f) => f.ciclo === caso.codigo);
}

const deCadaParcela = (filas: Awaited<ReturnType<typeof porParcela>>, caso: CasoDeMargen) =>
  caso.parcelas.map((_, i) => filas.find((f) => f.parcela === `${caso.codigo}-P${i + 1}`)!);

/** Si el ciclo sale en el cuerpo y en la sección por parcela (las dos o ninguna). */
async function sale(caso: CasoDeMargen, pedido: PeriodoLeido = {}): Promise<boolean> {
  const reportado = await rentabilidad(x, pedido);
  const enElCuerpo = reportado.filas.some((f) => f.ciclo === caso.codigo);
  expect((await porParcela(caso, pedido)).length > 0).toBe(enElCuerpo);
  return enElCuerpo;
}

beforeAll(async () => {
  x = await armarEscenarioDeMargen(entorno, 'Marcas y ciclos');
});

describe('la marca «Cosecha sin parcela»', () => {
  it('dos parcelas con cosecha sin parcela y sin ventas: cifras en cero y sin costo por unidad', async () => {
    const caso = await nuevoCaso(x, PRODUCTO, 2);
    await gastar(x, caso, { monto: '100' });
    await cosechar(x, caso);

    for (const fila of deCadaParcela(await porParcela(caso), caso)) {
      expect(fila).toMatchObject({ ingresos: '0.00', costoVendido: '0.00', ajusteVendido: '0.00', margen: '0.00' });
      expect(fila.marca).toContain('Cosecha sin parcela');
      expect(fila.costoPorUnidad).toBeNull();
    }
  });

  it('con una parcela cosechada y además cosecha sin parcela, cada una dice cuál es su caso', async () => {
    const caso = await nuevoCaso(x, PRODUCTO, 2);
    await gastar(x, caso, { monto: '100' });
    await cosechar(x, caso, caso.parcelas[0]);
    await cosechar(x, caso);

    const [primera, segunda] = deCadaParcela(await porParcela(caso), caso);
    expect(primera!.marca).toContain('Parte de la cosecha sin parcela (100 de 200 ');
    expect(segunda!.marca).toContain('Cosecha sin parcela (100 de 200 ');
    expect([primera!.costoPorUnidad, segunda!.costoPorUnidad]).toEqual([null, null]);
  });

  it('la parcela perdida por completo y sin ventas sigue siendo «Pérdida total»', async () => {
    const caso = await nuevoCaso(x, PRODUCTO, 2);
    await gastar(x, caso, { monto: '100' });
    const ficha = (await x.propietario.get(`${RUTA_DE_CICLOS}/${caso.cicloId}`)).cuerpo.parcelas as Array<
      Record<string, string>
    >;
    const perdida = await x.propietario.post('/api/cultivos/perdidas', {
      ...{ cicloId: caso.cicloId, fecha: '2026-08-01', causa: 'granizo', monto: '20.00', soporte: 'ninguno' },
      parcelas: [
        {
          parcelaId: caso.parcelas[1],
          superficieM2: ficha.find((f) => f.parcelaId === caso.parcelas[1])!.areaSembradaM2,
        },
      ],
    });
    expect(perdida.estado, JSON.stringify(perdida.cuerpo)).toBe(201);
    await cosechar(x, caso);

    const [primera, segunda] = deCadaParcela(await porParcela(caso), caso);
    expect(primera!.marca).toContain('Cosecha sin parcela');
    expect(segunda).toMatchObject({ margen: null, ingresos: null });
    expect(segunda!.marca).toContain('Pérdida total');
    expect(segunda!.marca).not.toContain('Cosecha sin parcela');
  });
});

describe('qué ciclos salen en la rentabilidad', () => {
  async function cerradoYVendido() {
    const caso = await nuevoCaso(x);
    await gastar(x, caso, { monto: '1000' });
    const [loteId] = await cosechar(x, caso);
    const lote = { articuloId: caso.articulos[0]!, loteId: loteId! };
    const venta = await vender(x, { ...lote, cantidad: '100', ingreso: '1000.00' });
    await cerrar(x, caso);
    return { caso, lote, venta };
  }

  it('el cerrado el año anterior sin movimiento ni existencia no sale', async () => {
    const { caso } = await cerradoYVendido();

    expect(await sale(caso)).toBe(true);
    expect(await sale(caso, AL_ANIO_SIGUIENTE)).toBe(false);
  });

  it('con existencia sale, aunque su producto no tenga precio', async () => {
    const caso = await nuevoCaso(x);
    await gastar(x, caso, { monto: '1000' });
    await cosechar(x, caso);
    await cerrar(x, caso);
    await comoPropietario(
      `update cultivos.renglones_de_cosecha r set precio_de_referencia = null
         from cultivos.cosechas c where c.id = r.cosecha_id and c.ciclo_id = $1`,
      [caso.cicloId],
    );

    expect(await sale(caso, AL_ANIO_SIGUIENTE)).toBe(true);
  });

  it('con ventas y devoluciones del período que suman cero, sale', async () => {
    const { caso, lote, venta } = await cerradoYVendido();
    const diciembre = { desde: '2026-12-01', hasta: '2026-12-31' };
    expect(await sale(caso, diciembre)).toBe(false);

    await mediador.enviar(x.operador, 'inventarios.registrar_devolucion_de_venta', {
      origen: { modulo: 'cuentas-por-cobrar', documentoId: crypto.randomUUID() },
      fecha: '2026-12-02',
      renglones: [{ movimientoDeSalidaId: venta.movimientoId, cantidad: '10' }],
    });
    await vender(x, { ...lote, cantidad: '10', ingreso: '100.00', fecha: '2026-12-05' });

    const fila = (await rentabilidad(x, diciembre)).filas.find((f) => f.ciclo === caso.codigo)!;
    expect(fila).toMatchObject({ ingresos: '0.00', costoVendido: '0.00' });
  });

  it('el deterioro suma solo en el período que incluye el cierre; reabierto queda en cero', async () => {
    const caso = await nuevoCaso(x);
    await gastar(x, caso, { monto: '20000' });
    await cosechar(x, caso);
    const { deterioro } = await cerrar(x, caso);
    const deterioroDe = async (pedido: PeriodoLeido = {}) =>
      (await rentabilidad(x, pedido)).filas.find((f) => f.ciclo === caso.codigo)!.deterioroOtros;

    expect(Number(deterioro)).toBeGreaterThan(0);
    expect(await deterioroDe()).toBe(Number(deterioro).toFixed(2));
    expect(await deterioroDe(AL_ANIO_SIGUIENTE)).toBe('0.00');
    await reabrir(x, caso);
    expect(await deterioroDe()).toBe('0.00');
  });
});

describe('los totales de la rentabilidad por parcela', () => {
  it('tres parcelas iguales con Q100.00 repartidos suman Q100.00', async () => {
    const caso = await nuevoCaso(x, PRODUCTO, 3);
    await gastar(x, caso, { monto: '100' });
    await cosechar(x, caso);

    const repartido = deCadaParcela(await porParcela(caso), caso).map((f) => f.costoRepartido);

    expect(repartido.toSorted()).toEqual(['33.33', '33.33', '33.34']);
  });

  it('cuadra con la del ciclo, ciclo por ciclo y en el total', async () => {
    const casos = [await nuevoCaso(x, PRODUCTO, 3), await nuevoCaso(x, PRODUCTO, 2)];
    for (const caso of casos) {
      await gastar(x, caso, { monto: '1000' });
      const [loteId] = await cosechar(x, caso);
      await vender(x, { articuloId: caso.articulos[0]!, loteId: loteId!, cantidad: '33', ingreso: '100.00' });
    }

    const reportado = await rentabilidad(x);
    const seccion = reportado.secciones.find((s) => s.clave === 'por-parcela')!;
    const centavos = (valor: unknown) => Math.round(Number(valor ?? 0) * 100);

    for (const clave of ['ingresos', 'costoVendido', 'ajusteVendido', 'margen']) {
      for (const fila of reportado.filas) {
        const suma = seccion.filas
          .filter((f) => f.ciclo === fila.ciclo)
          .reduce((total, f) => total + centavos(f[clave]), 0);
        expect(suma, `${fila.ciclo} ${clave}`).toBe(centavos(fila[clave]));
      }
      expect(seccion.totales![clave], clave).toBe(reportado.totales![clave]);
    }
    expect(seccion.totales).not.toHaveProperty('superficie');
    expect(seccion.totales).not.toHaveProperty('costoPorUnidad');
  });
});
