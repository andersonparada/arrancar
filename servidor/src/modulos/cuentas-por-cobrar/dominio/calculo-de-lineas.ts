import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { LineaSinPrecio, ProductoNoVendible, VentaInvalida } from './errores-de-ventas.js';
import { exigirVendible } from './producto-vendible.js';
import {
  cantidadComoTexto,
  cantidadEnDiezmilesimas,
  importeBruto,
  multiplicarCantidades,
} from './importes-de-venta.js';
import { conElPrecioDelMenu, conElPrecioEscrito, type MenusDelDia } from './precio-del-menu.js';
import { conElPrecioAlVender, rebajaDeLinea } from './precio-al-vender.js';
import { descuentoDeLinea, sumas } from './totales-de-lineas.js';
import { lotesDeLasFilas, type LotesDeFila, type LotesPedidos } from './lotes-de-linea.js';
import { repartirCombo } from './reparto-de-combo.js';
import { importeDeVentaPorMonto } from './venta-por-monto.js';
import { conSusOpciones, type ConOpciones } from './opciones-de-linea.js';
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
  escenarioDeExencion?: number | null;
  conceptoDeIngresoId: string | null;
  activo: boolean;
  componentes: ComponenteParaVender[];
  /** Su precio se pacta en cada venta: `precioEnCentavos` es el menor sin autorización (puede ser 0). */
  precioPactado?: boolean;
  fueraDeBodega?: boolean;
}

export interface ComponenteParaVender {
  producto: ProductoParaVender;
  cantidadEnDiezmilesimas: number;
}

/** El descuento que pide quien vende: un monto o un porcentaje de la línea. El servidor decide el resto (S-09). */
export type DescuentoPedido = { tipo: 'monto' | 'porcentaje'; valor: string };

export interface LineaPedida extends LotesPedidos, ConOpciones {
  productoId: string;
  cantidad: string;
  descuento: DescuentoPedido | null;
  /** El menú del día del que se toma el precio. */
  menuId?: string | null;
  /** Solo en la venta con factura hecha en otro sistema: el precio que ella dice. Sin `precioEscrito` no se mira. */
  precioUnitario?: string | null;
  /** El precio escrito al vender sin factura; pide su permiso si no es el normal. */
  precioAlVender?: string | null;
  /** «Deme Q25»: lo que se cobra por la línea; la cantidad es la de ese monto. */
  monto?: string | null;
}

/** Los topes de descuento de la empresa, en centésimas de punto porcentual (10 % = 1000). */
export interface TopesDeDescuento {
  sinPermisoEnCentesimas: number;
  maximoEnCentesimas: number;
}

export interface LineaCalculada extends LotesDeFila, ConOpciones {
  orden: number;
  /** El orden de la línea del combo a la que pertenece, si es un componente. */
  ordenDelCombo: number | null;
  productoId: string;
  descripcion: string;
  tipo: TipoDeProducto;
  descarga: DescargaDeProducto;
  articuloId: string | null;
  /** El menú del que salió el precio; los componentes de un combo no lo llevan. */
  menuId: string | null;
  cantidad: string;
  precioUnitario: string;
  /** El importe de una venta por monto cuando cantidad por precio no lo da al centavo. */
  importePorMonto?: string | null;
  descuento: string;
  total: string;
  /** El descuento pasa del tope que se da sin permiso. */
  descuentoSobreElTope: boolean;
  /** El precio normal ese día; nulo si no se escribió otro. */
  precioDeReferencia: string | null;
  /** La referencia es el menor precio sin autorización de un producto cuyo precio se pacta. */
  precioPactado: boolean;
  /** Lo que se dejó de cobrar por el precio escrito, y si pasa del tope sin permiso. */
  rebajaEnCentavos: number;
  rebajaSobreElTope: boolean;
  claseFiscal: ClaseFiscalDeProducto;
  escenarioDeExencion?: number | null;
  conceptoDeIngresoId: string | null;
}

export interface CalculoDeVenta {
  lineas: LineaCalculada[];
  subtotalEnCentavos: number;
  descuentoEnCentavos: number;
  totalEnCentavos: number;
  /** Suma de los descuentos de las líneas que pasan del tope sin permiso. */
  descuentoSobreElTopeEnCentavos: number;
  /** Las rebajas de precio escrito, todas y las que pasan del tope sin permiso. */
  rebajaEnCentavos: number;
  rebajaSobreElTopeEnCentavos: number;
}

export interface OpcionesDeCalculo {
  topes: TopesDeDescuento;
  /**
   * La empresa controla existencias: se venden artículos y platillos (que descargan) y un bien sin existencia debe
   * vincularse a un artículo antes de venderse. Sin control, lo que descarga no se ofrece (§24.2).
   */
  controlaExistencias: boolean;
  /** Recetas y producción está encendido: lo que se hace al momento se puede vender. */
  hayProduccion?: boolean;
  /** Los menús activos del día de la venta que se nombran en las líneas. */
  menus?: MenusDelDia;
  /** Las líneas traen su precio porque copian una factura ya emitida (VCJ-9). */
  precioEscrito?: boolean;
}

type DatosDeLinea = Omit<LineaCalculada, 'orden' | 'ordenDelCombo' | 'descuentoSobreElTope' | 'descuento'> & {
  descuentoEnCentavos?: number;
};

const SIN_REBAJA = {
  precioDeReferencia: null,
  precioPactado: false,
  rebajaEnCentavos: 0,
  rebajaSobreElTope: false,
};

function lineaDe(producto: ProductoParaVender, cantidad: number, totalEnCentavos: number): DatosDeLinea {
  return {
    productoId: producto.id,
    descripcion: producto.nombre,
    tipo: producto.tipo,
    descarga: producto.descarga,
    articuloId: producto.articuloId,
    lotes: [],
    lotePorRegistrar: false,
    menuId: null,
    ...SIN_REBAJA,
    cantidad: cantidadComoTexto(cantidad),
    precioUnitario: deCentavos(producto.precioEnCentavos),
    total: deCentavos(totalEnCentavos),
    claseFiscal: producto.claseFiscal,
    escenarioDeExencion: producto.escenarioDeExencion ?? null,
    conceptoDeIngresoId: producto.conceptoDeIngresoId,
  };
}

/** Lo que vale la línea antes del descuento: cantidad por precio o, vendida por monto, el que ese monto fija. */
function brutoDe(producto: ProductoParaVender, pedida: LineaPedida, { maximoEnCentesimas }: TopesDeDescuento) {
  const cantidad = cantidadEnDiezmilesimas(pedida.cantidad);
  const [{ precioEnCentavos }, { monto, descuento }] = [producto, pedida];
  if (!monto) return { cantidad, bruto: importeBruto(precioEnCentavos, cantidad), importePorMonto: null };
  const venta = { monto, cantidadEnDiezmilesimas: cantidad, precioEnCentavos, descuento, maximoEnCentesimas };
  return { cantidad, ...importeDeVentaPorMonto(venta) };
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

function conSusLotes(pedida: LineaPedida, filas: DatosDeLinea[]): DatosDeLinea[] {
  const lotes = lotesDeLasFilas(pedida, filas);
  return filas.map((fila, i) => ({ ...fila, ...lotes[i]! }));
}

/** Los lotes y lo que se elige o quita, repartidos entre la línea y los componentes de su combo. */
const conLoElegido = (pedida: LineaPedida, filas: DatosDeLinea[]) =>
  conSusOpciones(pedida.opciones, conSusLotes(pedida, filas));

/**
 * Arma las líneas de una venta con los precios del servidor: el cliente manda producto, cantidad y descuento; un precio solo
 * si quien vende puede escribirlo (S-09). Solo la línea padre de un combo suma a la venta; sus componentes reparten el total (§4.3).
 */
export class CalculoDeLineas {
  constructor(private readonly opciones: OpcionesDeCalculo) {}

  /**
   * @throws RequiereInventarios o RequiereProduccion si algo no se puede vender.
   * @throws LineaSinPrecio si el producto no tiene precio mayor que cero.
   * @throws DescuentoSobreElMaximo si un descuento pasa del máximo o deja la línea sin total.
   * @throws VentaInvalida si una cantidad o un descuento no tienen el formato pedido.
   */
  calcular(pedidas: readonly LineaPedida[], productos: ReadonlyMap<string, ProductoParaVender>): CalculoDeVenta {
    const lineas: LineaCalculada[] = [];
    const armadas = pedidas.map((pedida) => {
      const armada = this.armarLinea(this.productoCon(pedida, productos), pedida);
      this.agregar(lineas, armada.filas, armada.sobreElTope);
      return armada;
    });
    return { lineas, ...sumas(armadas) };
  }

  /** El producto pedido con el precio del menú o el de la factura, si los hay. */
  private productoCon(pedida: LineaPedida, productos: ReadonlyMap<string, ProductoParaVender>): ProductoParaVender {
    const pedido = productos.get(pedida.productoId);
    if (!pedido) throw new ProductoNoVendible('Un producto de la venta no existe.');
    const delDia = conElPrecioDelMenu(pedido, pedida.menuId, this.opciones.menus);
    return this.opciones.precioEscrito ? conElPrecioEscrito(delDia, pedida.precioUnitario) : delDia;
  }

  /** La copia de una factura ya emitida trae su precio; lo demás puede escribirlo al vender. */
  private precioCobrado(delDia: ProductoParaVender, pedida: LineaPedida) {
    if (this.opciones.precioEscrito) return { producto: delDia, referenciaEnCentavos: null, pactado: false };
    return conElPrecioAlVender(delDia, pedida);
  }

  private armarLinea(delDia: ProductoParaVender, pedida: LineaPedida) {
    exigirVendible(delDia, this.opciones);
    const { producto, referenciaEnCentavos, pactado } = this.precioCobrado(delDia, pedida);
    if (producto.precioEnCentavos <= 0) throw new LineaSinPrecio(`«${producto.nombre}» no tiene precio.`);
    const { cantidad, bruto, importePorMonto } = brutoDe(producto, pedida, this.opciones.topes);
    const { enCentavos, sobreElTope } = descuentoDeLinea(pedida.descuento, bruto, this.opciones.topes);
    const rebaja = rebajaDeLinea(
      { nombre: producto.nombre, referenciaEnCentavos, bruto, cantidadEnDiezmilesimas: cantidad },
      this.opciones.topes,
    );
    const total = bruto - enCentavos;
    const padre = {
      ...lineaDe(producto, cantidad, total),
      importePorMonto,
      menuId: pedida.menuId ?? null,
      descuentoEnCentavos: enCentavos,
      precioDeReferencia: referenciaEnCentavos === null ? null : deCentavos(referenciaEnCentavos),
      precioPactado: pactado,
      rebajaEnCentavos: rebaja.enCentavos,
      rebajaSobreElTope: rebaja.sobreElTope,
    };
    const hijos = producto.tipo === 'combo' ? componentesDelCombo(producto, cantidad, total) : [];
    return { bruto, descuento: enCentavos, sobreElTope, rebaja, filas: conLoElegido(pedida, [padre, ...hijos]) };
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
