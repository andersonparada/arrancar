/**
 * CU-10 (respuesta del 2026-12-21 a los hallazgos de la revisión): el «Deterioro posible» de §3.6 en la hoja de costo y en
 * cultivos en proceso, con los casos de finca: con y sin presupuesto, sin producción esperada y sin precio.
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
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { RUTA_DE_REPORTES, leerReporte } from './soporte/escenario-de-reportes-de-cultivos.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let bodegaId = '';
let insumoId = '';
let rubroId = '';
let referencias: Awaited<ReturnType<typeof crearReferencias>>;

/** Un ciclo con su producción esperada y Q20.00 de insumos aplicados el 10 de mayo; el presupuesto es opcional. */
async function nuevoCiclo(
  codigo: string,
  datos: {
    cultivoId?: string;
    produccionEsperada?: string;
    presupuesto?: Array<{ mes: string; costoUnitario: string }>;
  },
): Promise<void> {
  const parcelaId = await crearParcelaSembrable(e, { codigo: `P-${codigo}`, uso: 'cultivo_anual' });
  const cambios = { codigo, cultivoId: datos.cultivoId ?? e.anualId, produccionEsperada: datos.produccionEsperada };
  const creado = await propietario.post(RUTA_DE_CICLOS, cuerpoDeCiclo(e, parcelaId, cambios));
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  const cicloId = creado.cuerpo.id as string;
  for (const { mes, costoUnitario } of datos.presupuesto ?? []) {
    const renglon = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/presupuesto`, {
      ...{ rubroId, concepto: 'Fertilizante', mes, cantidad: '10', unidad: 'qq', costoUnitario },
    });
    expect(renglon.estado, JSON.stringify(renglon.cuerpo)).toBe(201);
  }
  const aplicada = await propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha: '2026-05-10', bodegaId, rubroId },
    renglones: [{ articuloId: insumoId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
}

async function cultivoConProducto(nombre: string, precioDeReferencia: string | null): Promise<string> {
  const cultivo = await propietario.post('/api/cultivos/cultivos', {
    nombre,
    clase: 'anual',
    diasDeCiclo: 90,
    activo: true,
  });
  const articuloId = await crearArticuloDe(e.cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario.put(`/api/cultivos/cultivos/${cultivo.cuerpo.id}/productos`, {
    productos: [{ articuloId, papel: 'principal', cuentaEnProduccion: true, precioDeReferencia }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  return cultivo.cuerpo.id as string;
}

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'deteriororeportes');
  propietario = e.cuenta.propietario;
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  insumoId = await crearArticuloDe(e.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: insumoId, cantidad: '100', costoTotal: '200.00' }],
  });
  rubroId = (await propietario.post('/api/cultivos/rubros', { nombre: 'Insumos', orden: 1, activo: true })).cuerpo.id;
  const maiz = await propietario.put(`/api/cultivos/cultivos/${e.anualId}/productos`, {
    productos: [
      {
        articuloId: await crearArticuloDe(e.cuenta, referencias, {
          tipoDeInventario: 'producto_terminado',
          manejaLotes: true,
        }),
        papel: 'principal',
        cuentaEnProduccion: true,
        precioDeReferencia: '2.50',
      },
    ],
  });
  expect(maiz.estado, JSON.stringify(maiz.cuerpo)).toBe(200);
  const frijolId = await cultivoConProducto('Frijol', null);
  const mayo = { mes: '2026-05-01', costoUnitario: '3.00' };
  await nuevoCiclo('DET-A', { produccionEsperada: '4' });
  await nuevoCiclo('DET-B', { produccionEsperada: '100', presupuesto: [mayo] });
  await nuevoCiclo('DET-C', {});
  await nuevoCiclo('DET-D', { cultivoId: frijolId, produccionEsperada: '5' });
  await nuevoCiclo('DET-E', {
    produccionEsperada: '10',
    presupuesto: [mayo, { mes: '2026-09-01', costoUnitario: '4.00' }],
  });
});

const deLaHoja = (reporte: Awaited<ReturnType<typeof leerReporte>>) =>
  reporte.secciones.find((s) => s.clave === 'produccion')!;
const deterioros = (filas: Array<Record<string, string | null>>) =>
  Object.fromEntries(filas.map((f) => [f.ciclo, f.deterioroPosible]));

describe('deterioro posible en la hoja de costo', () => {
  it('sin presupuesto compara solo lo gastado: Q20 contra un valor neto de Q10 da Q10', async () => {
    const produccion = deLaHoja(await leerReporte('hoja-de-costo', propietario));

    expect(deterioros(produccion.filas)).toMatchObject({ 'DET-A': '10.00' });
    expect(produccion.notas.join(' ')).toContain('Sin presupuesto: solo lo gastado (DET-A)');
  });

  it('con presupuesto y producción de sobra no hay deterioro', async () => {
    const produccion = deLaHoja(await leerReporte('hoja-de-costo', propietario));

    expect(deterioros(produccion.filas)).toMatchObject({ 'DET-B': '0.00' });
  });

  it('sin producción esperada o sin precio sale vacío y el aviso lo nombra', async () => {
    const produccion = deLaHoja(await leerReporte('hoja-de-costo', propietario));

    expect(deterioros(produccion.filas)).toMatchObject({ 'DET-C': null, 'DET-D': null });
    expect(produccion.notas.join(' ')).toContain('sin_precio_para_valor_neto');
    expect(produccion.notas.join(' ')).toContain('DET-C, DET-D');
  });

  it('suma lo que falta por gastar: lo mayor entre el presupuesto sin gastar y el de los meses posteriores', async () => {
    const pedido = await propietario.get(`${RUTA_DE_REPORTES}/hoja-de-costo?desde=2026-01-01&hasta=2026-06-30`);

    // Gastado 20 + lo mayor de (70 - 20) y 40 = 70, contra 10 × 2.50 = 25: deterioro de 45.
    expect(deterioros(deLaHoja(pedido.cuerpo).filas)).toMatchObject({ 'DET-E': '45.00' });
  });
});

describe('deterioro posible en cultivos en proceso', () => {
  it('trae los mismos casos junto al costo acumulado y la leyenda de que no es partida contable', async () => {
    const proceso = await leerReporte('cultivos-en-proceso', propietario);

    expect(deterioros(proceso.filas)).toMatchObject({
      'DET-A': '10.00',
      'DET-B': '0.00',
      'DET-C': null,
      'DET-D': null,
    });
    expect(proceso.filas.find((f) => f.ciclo === 'DET-A')).toMatchObject({ costoAcumulado: '20.00' });
    expect(proceso.notas.join(' ')).toContain('no una partida contable');
    expect(proceso.notas.join(' ')).toContain('sin coproductos');
  });

  it('el aviso del deterioro con presupuesto posterior también sale aquí', async () => {
    const pedido = await propietario.get(`${RUTA_DE_REPORTES}/cultivos-en-proceso?desde=2026-01-01&hasta=2026-06-30`);

    expect(deterioros(pedido.cuerpo.filas)).toMatchObject({ 'DET-E': '45.00' });
  });
});
