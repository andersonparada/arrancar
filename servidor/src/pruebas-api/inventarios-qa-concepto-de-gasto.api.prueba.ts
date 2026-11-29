/**
 * Error hallado probando Inventarios de punta a punta: la lista de conceptos para el artículo y para las salidas a gasto
 * deja fuera los que llevan el costo a inventario o a activo fijo, pero el servidor sí los acepta al crear el artículo y al
 * registrar una salida. Cada prueba `it.fails` documenta ese hueco: al corregirlo, quitar el `.fails`.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { datosDeArticulo } from './inventarios.soporte.js';
import { entrada, prepararKardex, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';

const entorno = usarEntornoApi();
let e: EscenarioDeKardex;
let conceptoDeInventarioId: string;

const concepto = (cambios: Record<string, unknown>) =>
  e.cuenta.propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
    nombre: 'Concepto de prueba',
    tipoPorOmision: 'bien',
    esProductoAgropecuario: false,
    esActivoFijo: false,
    activo: true,
    ...cambios,
  });

beforeAll(async () => {
  e = await prepararKardex(entorno, 'qaconcepto');
  const creado = await concepto({ nombre: 'Mercadería para la venta', esInventario: true });
  conceptoDeInventarioId = creado.cuerpo.id;
  await entrada(e.cuenta.propietario, {
    bodegaId: e.bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId: e.articuloId, cantidad: '10', costoTotal: '20.00' }],
  });
});

describe('concepto de gasto que lleva el costo a inventario', () => {
  it.fails('un artículo no puede proponer como gasto un concepto de inventario', async () => {
    const respuesta = await e.cuenta.propietario.post(
      '/api/inventarios/articulos',
      datosDeArticulo(e.referencias, { conceptoDeGastoId: conceptoDeInventarioId }),
    );

    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
  });

  it.fails('una salida a gasto no acepta un concepto de inventario', async () => {
    const respuesta = await e.cuenta.propietario.post('/api/inventarios/salidas', {
      fecha: '2026-03-02',
      bodegaId: e.bodegaId,
      destino: 'gasto',
      conceptoDeGastoId: conceptoDeInventarioId,
      localidadId: null,
      departamentoId: null,
      entregadoA: 'Pedro',
      observaciones: null,
      renglones: [{ articuloId: e.articuloId, loteId: null, unidadId: null, costoTotal: null, cantidad: '1' }],
    });

    expect(respuesta.estado).toBeGreaterThanOrEqual(400);
  });
});
