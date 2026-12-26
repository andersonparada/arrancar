/**
 * CU-10 (séptima revisión): un ciclo cerrado a `hasta` no muestra «Deterioro posible» (el cierre ya midió el suyo); leído
 * antes del cierre o reabierto, se calcula como ciclo abierto.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada, salida } from './soporte/escenario-de-kardex.js';
import { RUTA_DE_REPORTES, type ReporteLeido } from './soporte/escenario-de-reportes-de-cultivos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let bodegaId = '';
let maizId = '';
let cicloId = '';
let referencias: Awaited<ReturnType<typeof crearReferencias>>;

const NOTA = /Ya cerrados: su deterioro es el que midió el cierre[^:]*: CE-1\./;

/** Un ciclo con presupuesto de Q100,000, Q80,000 aplicados y producción esperada que vale Q90,000. */
async function prepararCiclo(insumoId: string): Promise<void> {
  const parcelaId = await crearParcelaSembrable(e, { codigo: 'CE-P', uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(e, parcelaId, { codigo: 'CE-1', produccionEsperada: '36000' }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  cicloId = creado.cuerpo.id as string;
  const rubro = await propietario.post('/api/cultivos/rubros', { nombre: 'Insumos', orden: 1, activo: true });
  const rubroId = rubro.cuerpo.id as string;
  const renglon = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/presupuesto`, {
    ...{ rubroId, concepto: 'Fertilizante', mes: '2026-05-01', cantidad: '10', unidad: 'qq', costoUnitario: '10000' },
  });
  expect(renglon.estado, JSON.stringify(renglon.cuerpo)).toBe(201);
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha: '2026-05-10', bodegaId, rubroId },
    renglones: [{ articuloId: insumoId, cantidad: '40000' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
}

/** Cosecha muy por debajo de la esperada y cierre el 30 de septiembre: el cierre mide el deterioro. */
async function cosecharYCerrar(): Promise<void> {
  const cosecha = await propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha: '2026-09-15', bodegaId },
    renglones: [{ articuloId: maizId, cantidad: '100', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  const [{ loteId }] = cosecha.cuerpo.renglones as [{ loteId: string }];
  const sacada = await salida(
    propietario,
    { referencias },
    {
      ...{ bodegaId, fecha: '2026-09-20' },
      renglones: [{ articuloId: maizId, cantidad: '40', loteId }],
    },
  );
  expect(sacada.estado, JSON.stringify(sacada.cuerpo)).toBe(201);
  const cierre = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: '2026-09-30' });
  expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
}

async function produccionA(hasta: string) {
  const pedido = await propietario.get(`${RUTA_DE_REPORTES}/hoja-de-costo?desde=2026-01-01&hasta=${hasta}`);
  expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(200);
  const seccion = (pedido.cuerpo as ReporteLeido).secciones.find((s) => s.clave === 'produccion')!;
  return { fila: seccion.filas.find((f) => f.ciclo === 'CE-1')!, notas: seccion.notas.join(' ') };
}

const deterioroDelCierre = async () =>
  (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.filas.filter(
    (fila: { origen: string }) => fila.origen === 'deterioro_del_ciclo',
  ) as Array<{ monto: string }>;

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'deteriorocerrados');
  propietario = e.cuenta.propietario;
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  const insumoId = await crearArticuloDe(e.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  maizId = await crearArticuloDe(e.cuenta, referencias, { tipoDeInventario: 'producto_terminado', manejaLotes: true });
  await entrada(propietario, {
    ...{ bodegaId, fecha: '2026-03-01' },
    renglones: [{ articuloId: insumoId, cantidad: '100000', costoTotal: '200000.00' }],
  });
  const productos = await propietario.put(`/api/cultivos/cultivos/${e.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '2.50' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  await prepararCiclo(insumoId);
  await cosecharYCerrar();
});

const porDestino = async () => {
  const pedido = await propietario.get(`${RUTA_DE_REPORTES}/deterioro-por-destino?desde=2026-01-01&hasta=2026-12-31`);
  expect(pedido.estado, JSON.stringify(pedido.cuerpo)).toBe(200);
  return pedido.cuerpo as ReporteLeido;
};

describe('deterioro del cierre por destino (CU-CT-f)', () => {
  it('lo que salió antes del cierre va a su destino, el resto queda sin salida y suma el del cierre', async () => {
    const reporte = await porDestino();

    const [medido] = await deterioroDelCierre();
    const total = -Number(medido!.monto);
    expect(reporte.filas.map((f) => f.destino).sort()).toEqual(['Consumo (gasto)', 'Sin salida a la fecha del cierre']);
    expect(reporte.filas.reduce((suma, f) => suma + Number(f.monto), 0)).toBeCloseTo(total, 2);
    const [resumen] = reporte.secciones;
    expect(resumen!.filas).toHaveLength(2);
    expect(Number(resumen!.totales!.monto)).toBeCloseTo(total, 2);
    expect(reporte.notas.join(' ')).toContain('no dice qué es deducible');
  });
});

describe('deterioro posible de un ciclo cerrado', () => {
  it('cerrado a «hasta» sale vacío, con la nota de cerrados, y no toca el deterioro del cierre', async () => {
    const { fila, notas } = await produccionA('2026-12-31');

    expect(fila).toMatchObject({ deterioroPosible: null, costoReal: '80000.00' });
    expect(notas).toMatch(NOTA);
    const [medido, ...demas] = await deterioroDelCierre();
    expect(demas).toEqual([]);
    expect(Number(fila.deterioroDelCierre)).toBe(-Number(medido!.monto));
  });

  it('leído un día antes del cierre da Q10,000 y sin la nota', async () => {
    const { fila, notas } = await produccionA('2026-09-29');

    expect(fila.deterioroPosible).toBe('10000.00');
    expect(fila.deterioroDelCierre).toBeNull();
    expect(notas).not.toMatch(NOTA);
  });

  it('con «hasta» igual a la fecha del cierre ya sale vacío', async () => {
    const { fila, notas } = await produccionA('2026-09-30');

    expect(fila.deterioroPosible).toBeNull();
    expect(notas).toMatch(NOTA);
  });

  it('reabierto vuelve a calcularse y deja de mostrar el deterioro del cierre', async () => {
    const reabierto = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo: 'Faltaba un costo' });
    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);

    const { fila, notas } = await produccionA('2026-12-31');

    expect(fila.deterioroPosible).toBe('10000.00');
    expect(notas).not.toMatch(NOTA);
    expect(fila.deterioroDelCierre).toBeNull();
  });
});
