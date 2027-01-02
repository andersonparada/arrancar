/**
 * El concepto de ingreso de cada renglón de «Registrar su factura» (VISTA-96-C): lo vendido con concepto lo conserva; lo
 * vendido sin él lo dice quien registra, una vez por producto. La línea de la venta no se reescribe.
 */
import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import type { LineaVendidaPorLigar } from '../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';

export type TipoDeIngreso = 'bien' | 'servicio';

/** Artículo, platillo y bien sin existencia son bien; solo el servicio es servicio. Sale de la venta, no del concepto. */
export const tipoDeIngresoDe = (tipoVendido: string): TipoDeIngreso =>
  tipoVendido === 'servicio' ? 'servicio' : 'bien';

export interface LineaPorFacturar extends LineaVendidaPorLigar {
  productoId: string;
  descripcion: string;
}

export interface ConceptoDeIngresoPermitido {
  id: string;
  nombre: string;
  tipo: TipoDeIngreso;
}

export interface ConceptoElegido {
  productoId: string;
  conceptoDeIngresoId: string;
}

export interface ProductoSinConcepto {
  productoId: string;
  nombre: string;
  tipo: TipoDeIngreso;
}

/** La línea del combo repite el total de sus componentes, y lo que suma cero no va en la factura. */
export const vaEnLaFactura = ({ tipo, totalCentavos }: { tipo: string; totalCentavos: number }): boolean =>
  tipo !== 'combo' && totalCentavos > 0;

const pideConcepto = (linea: LineaPorFacturar): boolean => vaEnLaFactura(linea) && !linea.conceptoDeIngresoId;

/** Un renglón por producto, aunque esté en varios; de un combo, sus componentes. */
export function productosSinConcepto(lineas: readonly LineaPorFacturar[]): ProductoSinConcepto[] {
  const productos = new Map<string, ProductoSinConcepto>();
  for (const { productoId, descripcion, tipo } of lineas.filter(pideConcepto)) {
    productos.set(productoId, { productoId, nombre: descripcion, tipo: tipoDeIngresoDe(tipo) });
  }
  return [...productos.values()];
}

export interface ConceptoInactivoDeLaVenta {
  conceptoId: string;
  nombre: string;
  /** Los productos que se vendieron con él. */
  productos: string[];
}

/** Los conceptos con que se vendió algo y que hoy no se pueden usar: el Libro no admite la factura con ellos. */
export function conceptosInactivosDeLaVenta(
  lineas: readonly LineaPorFacturar[],
  inactivos: readonly { id: string; nombre: string }[],
): ConceptoInactivoDeLaVenta[] {
  const vendidas = lineas.filter(vaEnLaFactura);
  return inactivos.flatMap(({ id, nombre }) => {
    const conEl = vendidas.filter((linea) => linea.conceptoDeIngresoId === id);
    const productos = [...new Set(conEl.map(({ descripcion }) => descripcion))];
    return productos.length > 0 ? [{ conceptoId: id, nombre, productos }] : [];
  });
}

/**
 * El que se propone, que la persona confirma: el de la factura anterior si no hay duda de cuál fue (uno solo de ese
 * tipo que la venta no decía); si no, el que el producto tiene hoy. Solo si se puede usar.
 */
export function conceptoPropuesto(
  tipo: TipoDeIngreso,
  de: {
    permitidos: readonly ConceptoDeIngresoPermitido[];
    anteriores: readonly string[];
    delProducto: string | undefined;
  },
): string | null {
  const sirve = (id: string | undefined) => de.permitidos.some((c) => c.id === id && c.tipo === tipo);
  const anteriores = de.anteriores.filter(sirve);
  if (anteriores.length === 1) return anteriores[0]!;
  return sirve(de.delProducto) ? de.delProducto! : null;
}

export class FaltaElConceptoDeIngreso extends DatoInvalido {
  readonly codigo = 'concepto_de_ingreso_por_elegir';
}

function problemaDe(
  producto: ProductoSinConcepto,
  elegido: string | undefined,
  permitidos: readonly ConceptoDeIngresoPermitido[],
): string | null {
  if (!elegido) return `Diga el concepto de ingreso de «${producto.nombre}».`;
  if (permitidos.some(({ id, tipo }) => id === elegido && tipo === producto.tipo)) return null;
  return `Ese concepto ya no se puede usar. Elija otro para «${producto.nombre}».`;
}

/**
 * Las líneas con su concepto; lo elegido para un producto que ya lo tenía no se usa.
 * @throws FaltaElConceptoDeIngreso con un error por cada producto sin un concepto que sirva.
 */
export function conElConceptoElegido(
  lineas: readonly LineaPorFacturar[],
  elegidos: readonly ConceptoElegido[],
  permitidos: readonly ConceptoDeIngresoPermitido[],
): LineaPorFacturar[] {
  const elegido = new Map(elegidos.map((e) => [e.productoId, e.conceptoDeIngresoId]));
  const problemas = productosSinConcepto(lineas).flatMap((producto) => {
    const mensaje = problemaDe(producto, elegido.get(producto.productoId), permitidos);
    return mensaje ? [{ campo: `concepto.${producto.productoId}`, mensaje }] : [];
  });
  if (problemas.length > 0) throw new FaltaElConceptoDeIngreso(problemas[0]!.mensaje, problemas);
  return lineas.map((linea) =>
    pideConcepto(linea) ? { ...linea, conceptoDeIngresoId: elegido.get(linea.productoId)! } : linea,
  );
}
