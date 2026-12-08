import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/inventarios.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  crearArticulo,
  entrada,
  kardexDe,
  prepararKardex,
  type EscenarioDeKardex,
} from './soporte/escenario-de-kardex.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const entorno = usarEntornoApi();
const MODULO = 'cuentas-por-cobrar';
let e: EscenarioDeKardex;
let operador: Operador;

beforeAll(async () => {
  e = await prepararKardex(entorno, 'ordenesdeventa');
  operador = await operadorDeLaCuenta(e.cuenta);
});

afterAll(async () => {
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

const articuloNuevo = () => crearArticulo(e.cuenta.propietario, e.referencias);

const comprar = async (articuloId: string, fecha: string, [cantidad, costoTotal]: [string, string]) => {
  const respuesta = await entrada(e.cuenta.propietario, {
    bodegaId: e.bodegaId,
    fecha,
    renglones: [{ articuloId, cantidad, costoTotal }],
  });
  expect(respuesta.estado).toBe(201);
};

/** Lo que se pide: la cantidad (el 5 de marzo) o la cantidad con su fecha. */
type Pedido = string | { cantidad: string; fecha: string };
const comoPedido = (pedido: Pedido) =>
  typeof pedido === 'string' ? { cantidad: pedido, fecha: '2026-03-05' } : pedido;

const vender = (articuloId: string, ventaId: string, pedido: Pedido) => {
  const { cantidad, fecha } = comoPedido(pedido);
  return mediador.enviar(operador, 'inventarios.registrar_salida_por_venta', {
    origen: { modulo: MODULO, documentoId: ventaId },
    bodegaId: e.bodegaId,
    fecha,
    renglones: [{ articuloId, cantidad }],
  });
};

const devolver = (devolucionId: string, movimientoDeSalidaId: string, pedido: Pedido) => {
  const { cantidad, fecha } = comoPedido(pedido);
  return mediador.enviar(operador, 'inventarios.registrar_devolucion_de_venta', {
    origen: { modulo: MODULO, documentoId: devolucionId },
    fecha: typeof pedido === 'string' ? '2026-03-06' : fecha,
    renglones: [{ movimientoDeSalidaId, cantidad }],
  });
};

const anular = (clase: 'salida_por_venta' | 'devolucion_de_venta', documentoId: string) =>
  mediador.enviar(operador, 'inventarios.anular_documento_de_origen', {
    origen: { modulo: MODULO, documentoId },
    clase,
    motivo: 'La venta se anuló',
  });

const nuevoId = () => crypto.randomUUID();
const documentoDe = async (id: string) => (await e.cuenta.propietario.get(`/api/inventarios/documentos/${id}`)).cuerpo;
const saldoFinal = async (articuloId: string) => (await kardexDe(e.cuenta.propietario, articuloId)).renglones.at(-1);

describe('inventarios.registrar_salida_por_venta', () => {
  it('descarga al costo del método, queda ligada a su origen y responde el costo por línea', async () => {
    const articulo = await articuloNuevo();
    await comprar(articulo, '2026-03-01', ['100', '200.00']);
    const ventaId = nuevoId();

    const respuesta = await vender(articulo, ventaId, '40');

    expect(respuesta).toMatchObject({ costoCentavos: 8000, porLinea: [{ articuloId: articulo, costoCentavos: 8000 }] });
    const documento = await documentoDe(respuesta.documentoId);
    expect(documento).toMatchObject({
      clase: 'salida_por_venta',
      estado: 'vigente',
      moduloDeOrigen: MODULO,
      documentoDeOrigenId: ventaId,
      destino: null,
      bodegaId: e.bodegaId,
    });
    expect(documento.renglones[0]).toMatchObject({ cantidad: '40.0000', costoTotal: '80.00' });
  });

  it('repetir la orden, aun a la vez, deja una sola salida (único parcial por origen)', async () => {
    const articulo = await articuloNuevo();
    await comprar(articulo, '2026-03-01', ['100', '200.00']);
    const ventaId = nuevoId();

    const respuestas = await Promise.all([vender(articulo, ventaId, '10'), vender(articulo, ventaId, '10')]);
    const otra = await vender(articulo, ventaId, '10');

    expect(new Set([...respuestas, otra].map((r) => r.documentoId)).size).toBe(1);
    const [fila] = await comoPropietario<{ total: string }>(
      `select count(*)::text as total from inventarios.documentos where documento_de_origen_id = $1`,
      [ventaId],
    );
    expect(fila?.total).toBe('1');
    expect((await saldoFinal(articulo)).saldoCantidad).toBe('90.0000');
  });

  it('no deja la existencia negativa y no deja nada a medias', async () => {
    const articulo = await articuloNuevo();
    await comprar(articulo, '2026-03-01', ['10', '20.00']);
    const ventaId = nuevoId();

    await expect(vender(articulo, ventaId, '11')).rejects.toMatchObject({ codigo: 'existencia_negativa' });

    const filas = await comoPropietario(`select 1 from inventarios.documentos where documento_de_origen_id = $1`, [
      ventaId,
    ]);
    expect(filas).toHaveLength(0);
  });
});

describe('inventarios.registrar_devolucion_de_venta', () => {
  it('venta, compra con fecha anterior y devolución: el saldo queda como si la venta nunca hubiera salido', async () => {
    const articulo = await articuloNuevo();
    await comprar(articulo, '2026-03-01', ['100', '200.00']);
    const venta = await vender(articulo, nuevoId(), '40');
    const devolucion = await devolver(nuevoId(), venta.porLinea[0]!.movimientoId, '40');
    expect(devolucion.costoCentavos).toBe(8000);

    await comprar(articulo, '2026-03-02', ['100', '400.00']);

    const costoDe = async (id: string) => (await documentoDe(id)).renglones[0].costoTotal;
    expect(await costoDe(venta.documentoId)).toBe('120.00');
    expect(await costoDe(devolucion.documentoId)).toBe('120.00');
    expect(await saldoFinal(articulo)).toMatchObject({ saldoCantidad: '200.0000', saldoValor: '600.00' });
  });

  it('la devolución del mismo día va después de la venta (orden del día 2) y vuelve a la bodega', async () => {
    const articulo = await articuloNuevo();
    await comprar(articulo, '2026-03-01', ['10', '20.00']);
    const venta = await vender(articulo, nuevoId(), { cantidad: '10', fecha: '2026-03-05' });

    const devolucion = await devolver(nuevoId(), venta.porLinea[0]!.movimientoId, {
      cantidad: '10',
      fecha: '2026-03-05',
    });
    await vender(articulo, nuevoId(), { cantidad: '10', fecha: '2026-03-05' });

    const filas = await comoPropietario<{ tipo: string; orden_del_dia: number; costo_del_metodo: boolean }>(
      `select tipo, orden_del_dia, costo_del_metodo from inventarios.movimientos where documento_id = $1`,
      [devolucion.documentoId],
    );
    expect(filas).toEqual([{ tipo: 'entrada', orden_del_dia: 2, costo_del_metodo: true }]);
    expect(await saldoFinal(articulo)).toMatchObject({ saldoCantidad: '0.0000', saldoValor: '0.00' });
  });

  it('no devuelve más de lo vendido ni la salida de un consumo', async () => {
    const articulo = await articuloNuevo();
    await comprar(articulo, '2026-03-01', ['100', '200.00']);
    const venta = await vender(articulo, nuevoId(), '10');
    await devolver(nuevoId(), venta.porLinea[0]!.movimientoId, '6');

    await expect(devolver(nuevoId(), venta.porLinea[0]!.movimientoId, '5')).rejects.toMatchObject({
      codigo: 'devolucion_de_venta_mayor_que_la_salida',
    });
    await expect(devolver(nuevoId(), nuevoId(), '1')).rejects.toMatchObject({ codigo: 'no_encontrado' });
  });
});

describe('anular desde el origen (A-14)', () => {
  it('la ruta de Inventarios no anula el documento de una venta: no es de esa clase ni de ese origen', async () => {
    const articulo = await articuloNuevo();
    await comprar(articulo, '2026-03-01', ['100', '200.00']);
    const venta = await vender(articulo, nuevoId(), '10');

    const ruta = await e.cuenta.propietario.post(`/api/inventarios/salidas/${venta.documentoId}/anular`, {
      motivo: 'Intento',
    });

    expect(ruta.estado).toBe(404);
    expect((await documentoDe(venta.documentoId)).estado).toBe('vigente');
  });

  it('por la orden del origen se anula y deja el rastro en la auditoría', async () => {
    const articulo = await articuloNuevo();
    await comprar(articulo, '2026-03-01', ['100', '200.00']);
    const ventaId = nuevoId();
    const venta = await vender(articulo, ventaId, '10');

    await anular('salida_por_venta', ventaId);

    expect((await documentoDe(venta.documentoId)).estado).toBe('anulado');
    expect((await saldoFinal(articulo)).saldoCantidad).toBe('100.0000');
    const auditoria = await comoPropietario<{ motivo: string }>(
      `select motivo from core.auditoria where recurso = 'inventarios.salidas-por-venta' and accion = 'anular' and registro_id = $1`,
      [venta.documentoId],
    );
    expect(auditoria).toEqual([{ motivo: 'La venta se anuló' }]);
  });

  it('la salida con devoluciones vigentes espera a que se anulen ellas', async () => {
    const articulo = await articuloNuevo();
    await comprar(articulo, '2026-03-01', ['100', '200.00']);
    const ventaId = nuevoId();
    const devolucionId = nuevoId();
    const venta = await vender(articulo, ventaId, '10');
    await devolver(devolucionId, venta.porLinea[0]!.movimientoId, '4');

    await expect(anular('salida_por_venta', ventaId)).rejects.toMatchObject({ codigo: 'salida_con_devoluciones' });
    await anular('devolucion_de_venta', devolucionId);
    await anular('salida_por_venta', ventaId);

    expect((await saldoFinal(articulo)).saldoCantidad).toBe('100.0000');
  });
});

describe('tablas', () => {
  it('la base protege las clases de venta y el origen aunque se escriba sin pasar por el dominio', async () => {
    const reglas = await comoPropietario<{ conname: string }>(
      `select conname from pg_constraint where conrelid = 'inventarios.documentos'::regclass
        and conname in ('documentos_origen_segun_clase', 'documentos_origen_completo', 'documentos_modulo_de_origen_largo')`,
      [],
    );
    const indices = await comoPropietario<{ indexdef: string }>(
      `select indexdef from pg_indexes where indexname = 'documentos_origen_unico'`,
      [],
    );

    expect(reglas.map((r) => r.conname).sort()).toEqual([
      'documentos_modulo_de_origen_largo',
      'documentos_origen_completo',
      'documentos_origen_segun_clase',
    ]);
    expect(indices[0]!.indexdef).toMatch(
      /UNIQUE.*empresa_id, clase, modulo_de_origen, documento_de_origen_id.*vigente/,
    );
  });
});
