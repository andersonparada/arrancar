import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import {
  DescuentoSobreElMaximo,
  LineaSinPrecio,
  ProductoNoVendible,
  ProductoPorVincular,
  VentaInvalida,
} from './errores-de-ventas.js';
import { RequiereInventarios, RequiereProduccion } from './errores-de-descarga.js';
import {
  cantidadComoTexto,
  cantidadEnDiezmilesimas,
  importeBruto,
  montoEnCentavos,
  multiplicarCantidades,
  pasaDelPorcentaje,
  porcentajeDe,
  porcentajeEnCentesimas,
} from './importes-de-venta.js';
import { conElPrecioDelMenu, conElPrecioEscrito, type MenusDelDia } from './precio-del-menu.js';
import { repartirCombo } from './reparto-de-combo.js';
import type { ClaseFiscalDeProducto, DescargaDeProducto, TipoDeProducto } from './producto.js';

/** Un producto tal como se necesita para venderlo: con su precio en centavos y, si es combo, sus componentes. */
export interface ProductoParaVender {
  id: string;
  nombre: string;
  tipo: TipoDeProducto;
  descarga: DescargaDeProducto;
  articuloId: string | null;
  precioEnCentavos: number;
  claseFiscal: ClaseFiscalDeProducto;
  conceptoDeIngresoId: string | null;
  activo: boolean;
  componentes: ComponenteParaVender[];
}

export interface ComponenteParaVender {
  producto: ProductoParaVender;
  cantidadEnDiezmilesimas: number;
}

/** El descuento que pide quien vende: un monto o un porcentaje de la línea. El servidor decide el resto (S-09). */
export type DescuentoPedido = { tipo: 'monto' | 'porcentaje'; valor: string };

export interface LineaPedida {
  productoId: string;
  cantidad: string;
  descuento: DescuentoPedido | null;
  /** El lote que se vende, si el artículo maneja lotes. */
  loteId?: string | null;
  /** El menú del día del que se toma el precio. */
  menuId?: string | null;
  /** Solo en la venta con factura hecha en otro sistema: el precio que ella dice. Sin `precioEscrito` no se mira. */
  precioUnitario?: string | null;
}

/** Los topes de descuento de la empresa, en centésimas de punto porcentual (10 % = 1000). */
export interface TopesDeDescuento {
  sinPermisoEnCentesimas: number;
  maximoEnCentesimas: number;
}

export interface LineaCalculada {
  orden: number;
  /** El orden de la línea del combo a la que pertenece, si es un componente. */
  ordenDelCombo: number | null;
  productoId: string;
  descripcion: string;
  tipo: TipoDeProducto;
  descarga: DescargaDeProducto;
  articuloId: string | null;
  /** Solo de la línea pedida; no se guarda en la venta. */
  loteId: string | null;
  /** El menú del que salió el precio; los componentes de un combo no lo llevan. */
  menuId: string | null;
  cantidad: string;
  precioUnitario: string;
  descuento: string;
  total: string;
  /** El descuento pasa del tope que se da sin permiso. */
  descuentoSobreElTope: boolean;
  claseFiscal: ClaseFiscalDeProducto;
  conceptoDeIngresoId: string | null;
}

export interface CalculoDeVenta {
  lineas: LineaCalculada[];
  subtotalEnCentavos: number;
  descuentoEnCentavos: number;
  totalEnCentavos: number;
  /** Suma de los descuentos de las líneas que pasan del tope sin permiso. */
  descuentoSobreElTopeEnCentavos: number;
}

export interface OpcionesDeCalculo {
  topes: TopesDeDescuento;
  /**
   * La empresa controla existencias: se venden artículos y platillos (que descargan) y un bien sin existencia debe
   * vincularse a un artículo antes de venderse. Sin control, lo que descarga no se ofrece (§24.2).
   */
  controlaExistencias: boolean;
  /** Los menús activos del día de la venta que se nombran en las líneas. */
  menus?: MenusDelDia;
  /** Las líneas traen su precio porque copian una factura ya emitida (VCJ-9). */
  precioEscrito?: boolean;
}

/** Revisa que el producto (y los componentes de un combo) se pueda vender según lo que la empresa usa. */
export function exigirVendible(
  producto: ProductoParaVender,
  { controlaExistencias }: { controlaExistencias: boolean },
) {
  if (!producto.activo) throw new ProductoNoVendible(`El producto «${producto.nombre}» está inactivo.`);
  if (producto.descarga !== 'ninguna' && !controlaExistencias) throw new RequiereInventarios(producto.nombre);
  if (producto.descarga === 'receta') throw new RequiereProduccion(producto.nombre);
  if (producto.tipo === 'bien_sin_existencia' && controlaExistencias) {
    throw new ProductoPorVincular(`«${producto.nombre}» debe vincularse a un artículo antes de venderse.`);
  }
  producto.componentes.forEach(({ producto: componente }) => exigirVendible(componente, { controlaExistencias }));
}

/** Solo lo que sale de la bodega lleva lote: en un servicio, un bien sin existencia o un combo no se ignora, se rechaza. */
function exigirLoteSoloConExistencia(producto: ProductoParaVender, { loteId }: LineaPedida): void {
  if (loteId && producto.descarga !== 'existencia') {
    throw new VentaInvalida(`«${producto.nombre}» no lleva lote.`);
  }
}

/** El descuento de una línea, en centavos, y si pasa del tope sin permiso; rechaza lo que pasa del máximo o deja el total en cero. */
function descuentoDeLinea(pedido: DescuentoPedido | null, bruto: number, topes: TopesDeDescuento) {
  if (!pedido) return { enCentavos: 0, sobreElTope: false };
  const enCentavos =
    pedido.tipo === 'monto'
      ? montoEnCentavos(pedido.valor, 'Descuento')
      : porcentajeDe(bruto, porcentajeEnCentesimas(pedido.valor));
  if (enCentavos >= bruto) throw new DescuentoSobreElMaximo('El descuento no puede dejar la línea sin total.');
  if (pasaDelPorcentaje(enCentavos, bruto, topes.maximoEnCentesimas)) {
    throw new DescuentoSobreElMaximo('El descuento pasa del máximo que permite la empresa.');
  }
  return { enCentavos, sobreElTope: pasaDelPorcentaje(enCentavos, bruto, topes.sinPermisoEnCentesimas) };
}

type DatosDeLinea = Omit<LineaCalculada, 'orden' | 'ordenDelCombo' | 'descuentoSobreElTope' | 'descuento'> & {
  descuentoEnCentavos?: number;
};

function lineaDe(producto: ProductoParaVender, cantidad: number, totalEnCentavos: number): DatosDeLinea {
  return {
    productoId: producto.id,
    descripcion: producto.nombre,
    tipo: producto.tipo,
    descarga: producto.descarga,
    articuloId: producto.articuloId,
    loteId: null,
    menuId: null,
    cantidad: cantidadComoTexto(cantidad),
    precioUnitario: deCentavos(producto.precioEnCentavos),
    total: deCentavos(totalEnCentavos),
    claseFiscal: producto.claseFiscal,
    conceptoDeIngresoId: producto.conceptoDeIngresoId,
  };
}

/** Los componentes de un combo reparten su total en proporción a lo que valen (CV-15); el residuo va al de mayor valor. */
function componentesDelCombo(combo: ProductoParaVender, cantidad: number, totalEnCentavos: number): DatosDeLinea[] {
  const cantidades = combo.componentes.map((c) => multiplicarCantidades(c.cantidadEnDiezmilesimas, cantidad));
  if (cantidades.some((c) => c <= 0)) throw new VentaInvalida('La cantidad del combo es demasiado pequeña.');
  const partes = repartirCombo(
    totalEnCentavos,
    combo.componentes.map((c, i) => ({
      precioEnCentavos: c.producto.precioEnCentavos,
      cantidadEnDiezmilesimas: cantidades[i]!,
    })),
  );
  return combo.componentes.map((c, i) => lineaDe(c.producto, cantidades[i]!, partes[i]!));
}

/**
 * Arma las líneas de una venta con los precios del servidor: el cliente manda producto, cantidad y descuento, nunca un
 * precio (S-09). Solo la línea padre de un combo suma a la venta; sus componentes reparten el total (§4.3).
 */
export class CalculoDeLineas {
  constructor(private readonly opciones: OpcionesDeCalculo) {}

  /**
   * @throws ProductoNoVendible, ProductoPorVincular, RequiereInventarios o RequiereProduccion si algo no se puede vender.
   * @throws LineaSinPrecio si el producto no tiene precio mayor que cero.
   * @throws DescuentoSobreElMaximo si un descuento pasa del máximo o deja la línea sin total.
   * @throws VentaInvalida si una cantidad o un descuento no tienen el formato pedido.
   */
  calcular(pedidas: readonly LineaPedida[], productos: ReadonlyMap<string, ProductoParaVender>): CalculoDeVenta {
    const lineas: LineaCalculada[] = [];
    let subtotal = 0;
    let descuento = 0;
    let sobreElTope = 0;
    for (const pedida of pedidas) {
      const pedido = productos.get(pedida.productoId);
      if (!pedido) throw new ProductoNoVendible('Un producto de la venta no existe.');
      const delDia = conElPrecioDelMenu(pedido, pedida.menuId, this.opciones.menus);
      const producto = this.opciones.precioEscrito ? conElPrecioEscrito(delDia, pedida.precioUnitario) : delDia;
      const armada = this.armarLinea(producto, pedida);
      subtotal += armada.bruto;
      descuento += armada.descuento;
      if (armada.sobreElTope) sobreElTope += armada.descuento;
      this.agregar(lineas, armada.filas, armada.sobreElTope);
    }
    return {
      lineas,
      subtotalEnCentavos: subtotal,
      descuentoEnCentavos: descuento,
      totalEnCentavos: subtotal - descuento,
      descuentoSobreElTopeEnCentavos: sobreElTope,
    };
  }

  private armarLinea(producto: ProductoParaVender, pedida: LineaPedida) {
    exigirVendible(producto, this.opciones);
    exigirLoteSoloConExistencia(producto, pedida);
    if (producto.precioEnCentavos <= 0) throw new LineaSinPrecio(`«${producto.nombre}» no tiene precio.`);
    const cantidad = cantidadEnDiezmilesimas(pedida.cantidad);
    const bruto = importeBruto(producto.precioEnCentavos, cantidad);
    const { enCentavos, sobreElTope } = descuentoDeLinea(pedida.descuento, bruto, this.opciones.topes);
    const total = bruto - enCentavos;
    const padre = {
      ...lineaDe(producto, cantidad, total),
      loteId: pedida.loteId ?? null,
      menuId: pedida.menuId ?? null,
      descuentoEnCentavos: enCentavos,
    };
    const hijos = producto.tipo === 'combo' ? componentesDelCombo(producto, cantidad, total) : [];
    return { bruto, descuento: enCentavos, sobreElTope, filas: [padre, ...hijos] };
  }

  /** Numera las filas en orden; las que siguen a la primera son componentes de ella. */
  private agregar(lineas: LineaCalculada[], filas: DatosDeLinea[], sobreElTope: boolean): void {
    const ordenDelPadre = lineas.length + 1;
    filas.forEach(({ descuentoEnCentavos, ...datos }, posicion) => {
      lineas.push({
        ...datos,
        orden: ordenDelPadre + posicion,
        ordenDelCombo: posicion === 0 ? null : ordenDelPadre,
        descuento: deCentavos(descuentoEnCentavos ?? 0),
        descuentoSobreElTope: posicion === 0 && sobreElTope,
      });
    });
  }
}
