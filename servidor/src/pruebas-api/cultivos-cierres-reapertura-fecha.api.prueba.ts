/**
 * CU-8, revisión de la reapertura: la reversa de un cierre rige en la fecha del cierre que se revierte (corte del
 * período), no en la de la anulación. Cerrar en el mes M, reabrir después y volver a cerrar en M deja el auxiliar en
 * cero al último día de M y el deterioro contado una sola vez.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ReferenciasDeArticulo } from './inventarios.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';

const ULTIMO_DIA_DEL_MES = '2026-10-31';
const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let barato = '';
let referencias: ReferenciasDeArticulo;
let cultivoId = '';
let bodegaId = '';
let contador = 0;

interface Fila {
  origen: string;
  fecha: string;
  monto: string;
  esReversa: boolean;
}

/** Un ciclo con Q20.00 de insumos y una cosecha de maíz que vale poco: al cerrar hay deterioro (Q25.00). */
async function cicloConDeterioro(): Promise<string> {
  const parcelaId = await crearParcelaSembrable(e, { codigo: `RF-${(contador += 1)}`, uso: 'cultivo_anual' });
  const creado = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(e, parcelaId, { codigo: `RFC-${contador}`, cultivoId }),
  );
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const cicloId = creado.cuerpo.id as string;
  const insumoId = await crearArticuloDe(e.cuenta, referencias, {
    tipoDeInventario: 'materia_prima',
  });
  await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  const rubro = await propietario.post('/api/cultivos/rubros', {
    nombre: `Rubro RF ${contador}`,
    orden: 1,
    activo: true,
  });
  for (const [cantidad, fecha] of [
    ['10', '2026-05-10'],
    ['5', '2026-09-20'],
  ] as const) {
    const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
      ...{ cicloId, fecha, bodegaId, rubroId: rubro.cuerpo.id },
      renglones: [{ articuloId: insumoId, cantidad }],
    });
    expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  }
  const cosecha = await propietario.post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha: '2026-09-15', bodegaId },
    renglones: [{ articuloId: barato, cantidad: '50', metodoDeMedicion: 'bascula' }],
  });
  expect(cosecha.estado, JSON.stringify(cosecha.cuerpo)).toBe(201);
  return cicloId;
}

const cerrar = (cicloId: string) =>
  propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/cerrar`, { fecha: ULTIMO_DIA_DEL_MES });
const reabrir = (cicloId: string) =>
  propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/reabrir`, { motivo: 'Faltaba un costo' });

/** Las filas del auxiliar con fecha hasta el último día de M. */
async function filasHastaElCorte(cicloId: string): Promise<Fila[]> {
  const filas = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.filas as Fila[];
  return filas.filter((fila) => fila.fecha <= ULTIMO_DIA_DEL_MES);
}

const neto = (filas: Fila[], origen?: string) =>
  Math.round(
    filas.filter((fila) => !origen || fila.origen === origen).reduce((suma, fila) => suma + Number(fila.monto), 0) *
      100,
  );

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'reaperturafecha');
  propietario = e.cuenta.propietario;
  bodegaId = await crearBodega(propietario);
  referencias = await crearReferencias(propietario);
  cultivoId = (
    await propietario.post('/api/cultivos/cultivos', {
      nombre: 'Maíz barato',
      clase: 'anual',
      diasDeCiclo: 120,
      activo: true,
    })
  ).cuerpo.id as string;
  barato = await crearArticuloDe(e.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario.put(`/api/cultivos/cultivos/${cultivoId}/productos`, {
    productos: [{ articuloId: barato, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia: '0.10' }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
});

describe('reabrir el cierre de un mes en el mes siguiente', () => {
  it('la reversa lleva la fecha del cierre: al último día de M el costo queda en proceso, sin liquidación ni deterioro', async () => {
    const cicloId = await cicloConDeterioro();
    expect((await cerrar(cicloId)).cuerpo.cierre).toMatchObject({ deterioro: '25.00' });

    const reabierto = await reabrir(cicloId);

    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    const filas = await filasHastaElCorte(cicloId);
    const reversas = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.filas.filter(
      (fila: Fila) => fila.esReversa && ['liquidacion', 'deterioro_del_ciclo'].includes(fila.origen),
    );
    expect(reversas.length).toBeGreaterThan(0);
    expect(reversas.every((fila: Fila) => fila.fecha === ULTIMO_DIA_DEL_MES)).toBe(true);
    expect(neto(filas, 'deterioro_del_ciclo')).toBe(0);
    expect(neto(filas, 'liquidacion')).toBe(0);
    expect(neto(filas)).toBeGreaterThan(0);
  });

  it('cerrar de nuevo en M deja el saldo en cero al último día de M y cuenta el deterioro una sola vez', async () => {
    const cicloId = await cicloConDeterioro();
    await cerrar(cicloId);
    await reabrir(cicloId);

    const otraVez = await cerrar(cicloId);

    expect(otraVez.estado, JSON.stringify(otraVez.cuerpo)).toBe(200);
    const filas = await filasHastaElCorte(cicloId);
    expect(neto(filas)).toBe(0);
    expect(neto(filas, 'deterioro_del_ciclo')).toBe(-2500);
  });
});
