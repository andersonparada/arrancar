import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  ConceptoPedible,
  DatosDeOrden,
  LineaDeOrden,
  LineaPedida,
  OpcionesDeOrden,
  Orden,
  PedidoAnterior,
  ProductoPedible,
} from '../../servicios/ordenes.api';

/** El valor de «qué pide» cuando no es un producto del catálogo. */
export const OTRA_COSA = '';

export interface RenglonDeOrden {
  clave: number;
  articuloId: string;
  descripcion: string;
  conceptoId: string;
  unidadId: string;
  cantidad: string;
  precioUnitario: string;
  montoEstimado: string;
  precioConIva: boolean;
  exento: boolean;
  combustibleId: string;
  galones: string;
  /** Lo que ya se había pedido antes, para decirlo junto al precio. */
  precioAnterior: string | null;
  /** La moneda de aquella vez, que puede no ser la de la orden. */
  monedaAnterior: string | null;
  /** Lo que tenía guardado la línea; se respeta mientras no se cambie qué es. */
  guardado: Pick<LineaPedida, 'tipo' | 'destinoDelCosto' | 'conceptoId' | 'articuloId'> | null;
}

export interface FormularioDeOrden {
  proveedorId: string;
  fecha: string;
  fechaEsperada: string;
  localidadId: string;
  departamentoId: string;
  moneda: string;
  tipoDeCambioPactado: string;
  condiciones: string;
  observaciones: string;
  lineas: RenglonDeOrden[];
}

let ultimaClave = 0;

export const renglonNuevo = (cambios: Partial<RenglonDeOrden> = {}): RenglonDeOrden => ({
  clave: ++ultimaClave,
  ...{ articuloId: OTRA_COSA, descripcion: '', conceptoId: '', unidadId: '' },
  ...{ cantidad: '', precioUnitario: '', montoEstimado: '' },
  ...{ precioConIva: true, exento: false, combustibleId: '', galones: '' },
  ...{ precioAnterior: null, monedaAnterior: null },
  guardado: null,
  ...cambios,
});

export const ordenNueva = (hoy: string): FormularioDeOrden => ({
  ...{ proveedorId: '', fecha: hoy, fechaEsperada: '', localidadId: '', departamentoId: '' },
  ...{ moneda: 'GTQ', tipoDeCambioPactado: '', condiciones: '', observaciones: '' },
  lineas: [renglonNuevo()],
});

/** «280.000000» como «280»; «280.500000» como «280.50». */
export function numeroCorto(valor: string | null, decimales = 0): string {
  if (!valor) return '';
  const [enteros = '0', fraccion = ''] = valor.split('.');
  const util = fraccion.replace(/0+$/, '');
  const relleno = util.length ? util.padEnd(decimales, '0') : '';
  return relleno ? `${enteros}.${relleno}` : enteros;
}

const renglonDeLinea = (linea: LineaDeOrden): RenglonDeOrden =>
  renglonNuevo({
    articuloId: linea.articuloId ?? OTRA_COSA,
    descripcion: linea.descripcion,
    conceptoId: linea.conceptoId,
    unidadId: linea.unidadId ?? '',
    cantidad: numeroCorto(linea.cantidad),
    precioUnitario: numeroCorto(linea.precioUnitario, 2),
    montoEstimado: numeroCorto(linea.montoEstimado, 2),
    precioConIva: linea.precioConIva,
    exento: linea.exento,
    combustibleId: linea.combustible?.combustibleId ?? '',
    galones: numeroCorto(linea.combustible?.galones ?? null),
    guardado: linea,
  });

export const formularioDeOrden = (orden: Orden): FormularioDeOrden => ({
  proveedorId: orden.proveedorId,
  fecha: orden.fecha,
  fechaEsperada: orden.fechaEsperada ?? '',
  localidadId: orden.localidadId ?? '',
  departamentoId: orden.departamentoId ?? '',
  moneda: orden.moneda,
  tipoDeCambioPactado: numeroCorto(orden.tipoDeCambioPactado),
  condiciones: orden.condiciones ?? '',
  observaciones: orden.observaciones ?? '',
  lineas: orden.lineas.map(renglonDeLinea),
});

/** «Pedir otra vez»: lo mismo, con fecha de hoy y sin fecha esperada. */
export const copiaDeOrden = (orden: Orden, hoy: string): FormularioDeOrden => ({
  ...formularioDeOrden(orden),
  fecha: hoy,
  fechaEsperada: '',
});

/** El precio de aquella vez solo se copia si la orden va en la misma moneda: nunca se convierte ni se reetiqueta. */
export const renglonDelPedido = (pedido: PedidoAnterior, moneda: string): RenglonDeOrden =>
  renglonNuevo({
    articuloId: pedido.articuloId ?? OTRA_COSA,
    descripcion: pedido.descripcion,
    conceptoId: pedido.conceptoId,
    unidadId: pedido.unidadId ?? '',
    cantidad: numeroCorto(pedido.cantidad),
    precioUnitario: pedido.moneda === moneda ? numeroCorto(pedido.precioUnitario, 2) : '',
    precioAnterior: pedido.precioUnitario,
    monedaAnterior: pedido.moneda,
    precioConIva: pedido.precioConIva,
    guardado: pedido,
  });

export const estaVacio = (renglon: RenglonDeOrden): boolean =>
  !renglon.articuloId && !renglon.descripcion.trim() && !renglon.cantidad.trim();

/** Agrega algo ya pedido antes, ocupando el primer renglón si aún está en blanco. */
export function conElPedido(orden: FormularioDeOrden, pedido: PedidoAnterior): RenglonDeOrden[] {
  const { lineas, moneda } = orden;
  const nuevo = renglonDelPedido(pedido, moneda);
  return lineas.length === 1 && estaVacio(lineas[0]!) ? [nuevo] : [...lineas, nuevo];
}

/** Los «para qué es» que llevan el costo a la bodega. */
export const paraBodega = (conceptos: ConceptoPedible[]): ConceptoPedible[] => conceptos.filter((c) => c.esInventario);

/** Al elegir un producto, se llenan su nombre, su unidad y, si solo hay una posibilidad, para qué es. */
export function conElProducto(
  renglon: RenglonDeOrden,
  producto: ProductoPedible | undefined,
  conceptos: ConceptoPedible[],
): RenglonDeOrden {
  if (!producto) return { ...renglon, articuloId: OTRA_COSA, descripcion: '', conceptoId: '', unidadId: '' };
  return {
    ...renglon,
    articuloId: producto.id,
    descripcion: producto.nombre,
    conceptoId: paraBodega(conceptos).length === 1 ? paraBodega(conceptos)[0]!.id : '',
    unidadId: producto.unidadBaseId,
    precioAnterior: null,
    combustibleId: '',
    galones: '',
  };
}

type Clasificacion = Pick<LineaPedida, 'tipo' | 'destinoDelCosto'>;

function destinoDe(concepto: ConceptoPedible, conBodega: boolean): LineaPedida['destinoDelCosto'] {
  if (concepto.tipoPorOmision === 'servicio') return 'gasto';
  if (conBodega && concepto.esInventario) return 'inventario';
  return concepto.esActivoFijo ? 'activo_fijo' : 'gasto';
}

/** El usuario no dice «bien» ni «gasto»: sale de lo que pide y para qué es. */
export function clasificacionDe(renglon: RenglonDeOrden, opciones: OpcionesDeOrden): Clasificacion {
  const { guardado, conceptoId, articuloId } = renglon;
  if (guardado && guardado.conceptoId === conceptoId && (guardado.articuloId ?? OTRA_COSA) === articuloId)
    return { tipo: guardado.tipo, destinoDelCosto: guardado.destinoDelCosto };
  if (articuloId) return { tipo: 'bien', destinoDelCosto: 'inventario' };
  const concepto = opciones.conceptos.find((c) => c.id === conceptoId);
  if (!concepto) return { tipo: 'bien', destinoDelCosto: 'gasto' };
  return { tipo: concepto.tipoPorOmision, destinoDelCosto: destinoDe(concepto, opciones.conBodega) };
}

export function lineaPedida(renglon: RenglonDeOrden, opciones: OpcionesDeOrden): LineaPedida {
  const { articuloId, combustibleId } = renglon;
  const precio = textoONulo(renglon.precioUnitario);
  return {
    ...clasificacionDe(renglon, opciones),
    conceptoId: renglon.conceptoId,
    descripcion: renglon.descripcion.trim(),
    articuloId: articuloId || null,
    unidadId: renglon.unidadId || null,
    cantidad: renglon.cantidad.trim(),
    precioUnitario: precio,
    montoEstimado: precio ? null : textoONulo(renglon.montoEstimado),
    precioConIva: renglon.precioConIva,
    exento: renglon.exento,
    combustible: combustibleId ? { combustibleId, galones: renglon.galones.trim() } : null,
  };
}

export const datosDeOrden = (f: FormularioDeOrden, opciones: OpcionesDeOrden): DatosDeOrden => ({
  proveedorId: f.proveedorId,
  fecha: f.fecha,
  fechaEsperada: f.fechaEsperada || null,
  localidadId: f.localidadId || null,
  departamentoId: f.departamentoId || null,
  moneda: f.moneda,
  tipoDeCambioPactado: f.moneda === 'GTQ' ? null : textoONulo(f.tipoDeCambioPactado),
  condiciones: textoONulo(f.condiciones),
  observaciones: textoONulo(f.observaciones),
  lineas: f.lineas.map((renglon) => lineaPedida(renglon, opciones)),
});

/** Lo que falta antes de guardar, dicho como se corrige; vacío si se puede enviar al servidor. */
export function faltantesDe(f: FormularioDeOrden, opciones: OpcionesDeOrden): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!f.proveedorId) errores.proveedorId = 'Elija a quién le pide.';
  if (opciones.localidadObligatoria && !f.localidadId) errores.localidadId = 'Elija para qué localidad es.';
  f.lineas.forEach((linea, i) => {
    if (!linea.descripcion.trim()) errores[`lineas.${i}.descripcion`] = 'Escriba qué pide.';
    if (!linea.conceptoId) errores[`lineas.${i}.conceptoId`] = 'Elija para qué es.';
    if (!(Number(linea.cantidad) > 0)) errores[`lineas.${i}.cantidad`] = 'Escriba cuánto pide.';
  });
  return errores;
}

/** Suma informativa de lo escrito; `null` si alguna línea no tiene precio ni estimado. El total lo calcula el servidor. */
export function sumaEscrita(lineas: RenglonDeOrden[]): number | null {
  let suma = 0;
  for (const { cantidad, precioUnitario, montoEstimado } of lineas) {
    const monto = precioUnitario ? Number(cantidad) * Number(precioUnitario) : Number(montoEstimado || Number.NaN);
    if (!Number.isFinite(monto)) return null;
    suma += monto;
  }
  return suma > 0 ? suma : null;
}
