/** El caso I de `PRODUCCION.md` §14.1: el lote A1, 30 frascos y un banana split vendidos. */
import { expect } from 'vitest';
import { crearProducto } from '../ventas-con-descarga.soporte.js';
import { VENTAS, ventaDe } from '../ventas-y-cobros.soporte.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import { fijarVariable } from './escenario-de-ajustes.js';
import { HOY, configurarEmpresa, registrarProveedor } from './escenario-de-documentos.js';
import { anotar, gasto, lote } from './escenario-de-lotes.js';
import { prepararMermelada } from './escenario-de-mermelada.js';
import { conUnidades } from './escenario-de-produccion.js';
import type { EscenarioDeRecepciones } from './escenario-de-recepciones.js';
import {
  bananaSplit,
  prepararVentaConReceta,
  venderEnEfectivo,
  type EscenarioConReceta,
} from './escenario-de-venta-con-receta.js';

export async function prepararReporteConVentas(entorno: EntornoApi, nombre: string, modulos: string[] = []) {
  const e = await prepararVentaConReceta(entorno, nombre, modulos);
  await fijarVariable(entorno, e, { clave: 'produccion.costos.incluir_mano_de_obra', valor: true });
  const produccion = await conUnidades(e);
  const m = await prepararMermelada(produccion);
  await anotar(e.cuenta.propietario, lote(produccion, m, { consumos: gasto(m, { fresaUsada: '80' }) }));
  const frasco = await crearProducto(e, {
    ...{ tipo: 'articulo', articuloId: m.producto, descarga: 'existencia', precio: '30.00' },
  });
  const [{ id: loteId }] = (await comoPropietario<{ id: string }>(
    `select lote_id as id from produccion.ordenes where empresa_id = $1`,
    [e.cuenta.empresaId],
  )) as [{ id: string }];
  const split = await bananaSplit(e);
  const frascos = ventaDe(e, {
    lineas: [{ productoId: frasco, cantidad: '30', loteId }],
    pagos: [{ medioId: e.medios.efectivo, monto: '900.00' }],
  });
  const vendidos = await e.vendedor.post(VENTAS, frascos);
  expect(vendidos.estado, JSON.stringify(vendidos.cuerpo)).toBe(201);
  const helado = await venderEnEfectivo(e, [{ productoId: split.productoId, precio: 35 }]);
  expect(helado.estado, JSON.stringify(helado.cuerpo)).toBe(201);
  return { e, produccion, m };
}

/** Lo que hace falta en una cuenta de ventas para comprar con factura: un flete solo se reparte entre esas entradas. */
export async function prepararComprasConFactura(e: EscenarioConReceta): Promise<EscenarioDeRecepciones> {
  await configurarEmpresa(e.cuenta);
  const { proveedorId, terceroId } = await registrarProveedor(e.cuenta, 'Molino del Valle');
  const concepto = await e.cuenta.propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
    ...{ nombre: 'Materia prima', tipoPorOmision: 'bien', esProductoAgropecuario: false },
    ...{ esActivoFijo: false, esInventario: true, activo: true },
  });
  expect(concepto.estado, JSON.stringify(concepto.cuerpo)).toBe(201);
  return {
    ...{ cuenta: e.cuenta, referencias: e.referencias, bodegaId: e.bodegaId, articuloId: '' },
    ...{ proveedorId, terceroId, conceptoId: concepto.cuerpo.id, combustibleId: '' },
    conceptoDeInventarioId: concepto.cuerpo.id,
  };
}

/** Vende de contado con otra fecha; la empresa con datos fiscales pide el motivo de la venta de control. */
export async function venderConFecha(
  e: EscenarioConReceta,
  productoId: string,
  datos: { precio: number; fecha: string },
) {
  const venta = ventaDe(e, {
    ...{ motivoDeControl: 'contingencia', lineas: [{ productoId, cantidad: '1' }] },
    ...(datos.fecha === HOY ? {} : { fecha: datos.fecha, motivoDeRetrofecha: 'Se anotó al día siguiente' }),
    pagos: [{ medioId: e.medios.efectivo, monto: datos.precio.toFixed(2) }],
  });
  const respuesta = await e.cuenta.propietario.post(VENTAS, venta);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
}
