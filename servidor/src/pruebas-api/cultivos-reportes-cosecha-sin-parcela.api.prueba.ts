/**
 * CU-7h (`diseno-cultivos.md`, «CU-7h: diseño», grupo B): con parte de la cosecha sin parcela, el costo por unidad y el
 * rendimiento de cada parcela salen vacíos y marcados; el ciclo de una sola parcela la toma como suya.
 */
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  armarEscenarioDeMargen,
  gastar,
  nuevoCaso,
  type CasoDeMargen,
  type EscenarioDeMargen,
} from './soporte/escenario-de-margen-tras-cierre.js';
import type { ReporteLeido } from './soporte/escenario-de-reportes-de-cultivos.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let x: EscenarioDeMargen;
const PRODUCTO = [{ papel: 'principal' as const, precio: '100.00' }];

beforeAll(async () => {
  x = await armarEscenarioDeMargen(entorno, 'Cosecha sin parcela');
});

/** Una cosecha del principal: cantidad, parcela (nula: sin decirla) y fecha. */
async function cosechar(
  caso: CasoDeMargen,
  cantidad: string,
  { parcelaId = null, fecha = '2026-09-15' }: { parcelaId?: string | null; fecha?: string } = {},
) {
  const cosecha = await x.propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId: caso.cicloId, fecha, bodegaId: x.bodegaId, parcelaId },
    renglones: [{ articuloId: caso.articulos[0], cantidad, metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  return cosecha.cuerpo.id as string;
}

async function reporte(clave: string, caso: CasoDeMargen, periodo = 'desde=2026-01-01&hasta=2026-12-31') {
  const respuesta = await x.propietario.get(`/api/cultivos/reportes/${clave}?${periodo}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const cuerpo = respuesta.cuerpo as ReporteLeido;
  const seccion = cuerpo.secciones.find((s) => s.clave === 'por-parcela')!;
  const delCiclo = <T extends Record<string, unknown>>(filas: T[]) => filas.filter((f) => f.ciclo === caso.codigo);
  return {
    ciclo: delCiclo(cuerpo.filas)[0]!,
    parcelas: delCiclo(seccion.filas),
    subtotal: delCiclo(seccion.subtotales?.filas ?? [])[0],
    seccion,
  };
}

/** Un ciclo de dos parcelas iguales con Q12,000.00 de costo: Q6,000.00 cada una. */
async function casoDeDos() {
  const caso = await nuevoCaso(x, PRODUCTO, 2);
  await gastar(x, caso, { monto: '12000' });
  return caso;
}

describe('con parte de la cosecha sin parcela', () => {
  it('vacía el costo por unidad y el rendimiento de todas, con lo que falta, y el subtotal promedia', async () => {
    const caso = await casoDeDos();
    await cosechar(caso, '100', { parcelaId: caso.parcelas[0]! });
    await cosechar(caso, '60', { parcelaId: caso.parcelas[1]! });
    await cosechar(caso, '40');

    const renta = await reporte('rentabilidad', caso);
    const rendimientos = await reporte('rendimientos', caso);

    for (const fila of renta.parcelas.slice(0, 2)) {
      expect(fila).toMatchObject({ costoNeto: '6000.00', costoPorUnidad: null });
      expect(fila.marca).toContain('Parte de la cosecha sin parcela (40 de 200 ');
    }
    expect(renta.subtotal).toMatchObject({ cosechado: '200.0000', costoPorUnidad: '60.00' });
    expect(renta.seccion.totales).not.toHaveProperty('cosechado');
    expect(rendimientos.parcelas.map((f) => f.rendimiento)).toEqual([null, null, null]);
    expect(rendimientos.ciclo.rendimiento).toBe('200.00');
    expect(rendimientos.seccion.notas.join(' ')).toContain('queda vacío; vea el del ciclo');
  });

  it('la parcela sin nada anotado lo dice, y sin nada anotado el rendimiento no es cero', async () => {
    const caso = await casoDeDos();
    await cosechar(caso, '160', { parcelaId: caso.parcelas[0]! });
    await cosechar(caso, '40');
    const nada = await casoDeDos();
    await cosechar(nada, '40');

    const { parcelas } = await reporte('rentabilidad', caso);
    const sinNada = await reporte('rendimientos', nada);

    expect(parcelas[0]!.marca).toContain('Parte de la cosecha sin parcela (40 de 200 ');
    expect(parcelas[1]!.marca).toContain('Cosecha sin parcela (40 de 200 ');
    expect(parcelas[1]!.marca).not.toContain('Parte de');
    expect(sinNada.parcelas.map((f) => f.rendimiento)).toEqual([null, null, null]);
  });

  it('todo anotado da su costo por unidad, y una cosecha sin parcela anulada no vacía nada', async () => {
    const caso = await casoDeDos();
    await cosechar(caso, '120', { parcelaId: caso.parcelas[0]! });
    await cosechar(caso, '80', { parcelaId: caso.parcelas[1]! });
    const anulada = await cosechar(caso, '10');
    const baja = await x.propietario.post(`/api/cultivos/cosechas/${anulada}/anular`, { motivo: 'Se anotó dos veces' });
    expect(baja.estado, JSON.stringify(baja.cuerpo)).toBe(200);

    const { parcelas } = await reporte('rentabilidad', caso);

    expect(parcelas.map((f) => f.costoPorUnidad)).toEqual(['50.00', '75.00']);
    expect(parcelas.map((f) => f.marca).join()).not.toContain('sin parcela');
  });

  it('cada reporte mira su corte: lo de octubre no vacía noviembre', async () => {
    const caso = await casoDeDos();
    await cosechar(caso, '40', { fecha: '2026-10-15' });
    await cosechar(caso, '100', { parcelaId: caso.parcelas[0]!, fecha: '2026-11-10' });
    await cosechar(caso, '60', { parcelaId: caso.parcelas[1]!, fecha: '2026-11-10' });

    const noviembre = await reporte('rendimientos', caso, 'desde=2026-11-01&hasta=2026-11-30');
    const ambos = await reporte('rendimientos', caso, 'desde=2026-10-01&hasta=2026-11-30');
    const renta = await reporte('rentabilidad', caso, 'desde=2026-11-01&hasta=2026-11-30');

    expect(noviembre.parcelas.map((f) => f.rendimiento)).not.toContain(null);
    expect(ambos.parcelas.map((f) => f.rendimiento)).toEqual([null, null, null]);
    expect(renta.parcelas.slice(0, 2).map((f) => f.costoPorUnidad)).toEqual([null, null]);
  });
});

describe('lo que no vacía y lo que pesa más', () => {
  it('lo que no es del principal no vacía aunque no traiga parcela', async () => {
    const caso = await nuevoCaso(x, [...PRODUCTO, { papel: 'coproducto', precio: '1' }], 2);
    await gastar(x, caso, { monto: '100' });
    await cosechar(caso, '50', { parcelaId: caso.parcelas[0]! });
    await cosechar(caso, '50', { parcelaId: caso.parcelas[1]! });
    const rastrojo = await x.propietario.post('/api/cultivos/cosechas', {
      ...{ cicloId: caso.cicloId, fecha: '2026-09-15', bodegaId: x.bodegaId, parcelaId: null },
      renglones: [{ articuloId: caso.articulos[1], cantidad: '5', metodoDeMedicion: 'bascula' }],
    });
    expect(rastrojo.estado, JSON.stringify(rastrojo.cuerpo)).toBe(201);

    const { parcelas } = await reporte('rendimientos', caso);

    expect(parcelas.map((f) => [f.rendimiento !== null, f.marca])).toEqual([
      [true, null],
      [true, null],
    ]);
  });

  it('la pérdida total de una parcela se dice antes que la cosecha sin parcela', async () => {
    const caso = await casoDeDos();
    await cosechar(caso, '50', { parcelaId: caso.parcelas[0]! });
    await cosechar(caso, '10');
    const [parcela] = await comoPropietario<{ area: string }>(
      'select area_sembrada_m_2 as area from cultivos.parcelas_de_ciclos where ciclo_id = $1 and parcela_id = $2',
      [caso.cicloId, caso.parcelas[1]],
    );
    const perdida = await x.propietario.post('/api/cultivos/perdidas', {
      ...{ cicloId: caso.cicloId, fecha: '2026-09-15', causa: 'granizo', monto: '100' },
      ...{ soporte: 'acta_notarial', referenciaDelSoporte: 'A-1' },
      parcelas: [{ parcelaId: caso.parcelas[1], superficieM2: parcela!.area }],
    });
    expect(perdida.estado, JSON.stringify(perdida.cuerpo)).toBe(201);

    const { parcelas } = await reporte('rentabilidad', caso);

    expect(parcelas[1]!.marca).toContain('Pérdida total');
    expect(parcelas[1]!.marca).not.toContain('sin parcela');
  });

  it('el Excel de rendimientos lleva la columna de la marca', async () => {
    const periodo = 'desde=2026-01-01&hasta=2026-12-31';
    const exportado = await x.propietario.get(`/api/cultivos/reportes/rendimientos/exportar?${periodo}`);
    expect(exportado.estado).toBe(200);
    const libro = new ExcelJS.Workbook();
    await libro.xlsx.load(exportado.cuerpo as unknown as ExcelJS.Buffer);

    const celdas: string[] = [];
    for (const hoja of libro.worksheets) hoja.eachRow((fila) => fila.eachCell((celda) => celdas.push(celda.text)));

    expect(celdas).toContain('Cosecha anotada en la parcela');
    expect(celdas).toContain('Observación');
  });
});

describe('principales en unidades distintas', () => {
  it('la marca va sin cantidad y el subtotal no suma ni promedia', async () => {
    const caso = await nuevoCaso(x, [...PRODUCTO, { papel: 'coproducto', precio: '100.00' }], 2);
    const [, enCajas] = caso.articulos;
    await comoPropietario(`update inventarios.articulos set unidad_base_id = $2 where id = $1`, [
      enCajas,
      x.referencias.unidadDeCajaId,
    ]);
    await gastar(x, caso, { monto: '100' });
    const cosecha = await x.propietario.post('/api/cultivos/cosechas', {
      ...{ cicloId: caso.cicloId, fecha: '2026-09-15', bodegaId: x.bodegaId, parcelaId: null },
      renglones: caso.articulos.map((articuloId) => ({ articuloId, cantidad: '10', metodoDeMedicion: 'bascula' })),
    });
    expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);

    // Un ciclo no admite dos principales sin destino: se simula el que se cosechó con dos destinos.
    await comoPropietario(`update cultivos.renglones_de_cosecha set papel = 'principal' where articulo_id = $1`, [
      enCajas,
    ]);

    const { parcelas, subtotal } = await reporte('rentabilidad', caso);

    expect(parcelas[0]!.marca).toMatch(/Cosecha sin parcela(;|$)/);
    expect(subtotal).toMatchObject({ cosechado: null, costoPorUnidad: null });
  });
});

describe('el ciclo de una sola parcela', () => {
  it('toma como suyo lo anotado antes sin parcela, sin marca ni fila «Sin parcela»', async () => {
    const caso = await nuevoCaso(x, PRODUCTO, 1);
    await gastar(x, caso, { monto: '6000' });
    await cosechar(caso, '60', { parcelaId: caso.parcelas[0]! });
    await comoPropietario('update cultivos.cosechas set parcela_id = null where ciclo_id = $1', [caso.cicloId]);
    await cosechar(caso, '40', { parcelaId: caso.parcelas[0]! });

    const renta = await reporte('rentabilidad', caso);
    const rendimientos = await reporte('rendimientos', caso);

    expect(renta.parcelas).toEqual([expect.objectContaining({ cosechado: '100.0000', costoPorUnidad: '60.00' })]);
    expect(renta.parcelas[0]!.marca ?? '').not.toMatch(/sin parcela|Ingreso repartido/);
    expect(rendimientos.parcelas).toEqual([expect.objectContaining({ cosechado: '100.0000', marca: null })]);
  });
});

describe('las notas', () => {
  it('con no_pedir y nada anotado dicen una sola vez que la empresa no pide la parcela', async () => {
    const caso = await casoDeDos();
    await cosechar(caso, '40');
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: x.ventas.cuenta.empresaId });
    const cuerpo = { nivel: 'empresa', valor: 'no_pedir', motivo: 'Prueba' };
    const cambio = await entorno.soporte.put('/api/configuracion/cultivos.cosechas.pedir_parcela', cuerpo);
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(204);

    for (const clave of ['rentabilidad', 'rendimientos']) {
      const { seccion } = await reporte(clave, caso);
      expect(
        seccion.notas.filter((nota) => nota.includes('no pide la parcela')),
        clave,
      ).toHaveLength(1);
    }
  });
});
