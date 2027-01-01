/**
 * Lógica pura de la venta con factura: la factura y sus líneas tal como se escriben, si suman el total impreso, qué
 * falta y lo que se manda. El servidor vuelve a calcular y a revisar todo.
 */
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { TipoDeFactura, VentaConFacturaPedida } from '../../servicios/tipos-de-venta-con-factura';
import type { CondicionDeVenta, VentaPedida } from '../../servicios/ventas.api';
import {
  problemaDelCarrito,
  totalesDelCarrito,
  type LineaDelCarrito,
  type TotalesDelCarrito,
} from '../edicion-de-venta';
import type { Preparado } from '../opciones-de-venta';
import type { EleccionDeLotes } from '../lotes-de-la-linea';

/** Las facturas que admite la venta, por nombre; las cambiarias no existen de contado. */
export const TIPOS_DE_FACTURA: { valor: TipoDeFactura; texto: string; cambiaria: boolean }[] = [
  { valor: 'FACT' as const, texto: 'Factura (FACT)', cambiaria: false },
  { valor: 'FCAM' as const, texto: 'Factura cambiaria (FCAM)', cambiaria: true },
  { valor: 'FPEQ' as const, texto: 'Factura de pequeño contribuyente (FPEQ)', cambiaria: false },
  { valor: 'FCAP' as const, texto: 'Factura cambiaria de pequeño contribuyente (FCAP)', cambiaria: true },
  { valor: 'FARP' as const, texto: 'Factura del régimen primario (FARP)', cambiaria: false },
  { valor: 'FCRP' as const, texto: 'Factura cambiaria del régimen primario (FCRP)', cambiaria: true },
  { valor: 'FPEC' as const, texto: 'Factura del régimen pecuario (FPEC)', cambiaria: false },
  { valor: 'FCPC' as const, texto: 'Factura cambiaria del régimen pecuario (FCPC)', cambiaria: true },
].sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

export const esCambiaria = (tipo: string): boolean =>
  TIPOS_DE_FACTURA.some((cada) => cada.valor === tipo && cada.cambiaria);

export interface FacturaEnEdicion {
  /** Vacío: todavía no se sabe cuál es; se elige leyendo la factura. */
  tipoDte: TipoDeFactura | '';
  serie: string;
  numero: string;
  autorizacion: string;
  fechaDeEmision: string;
  /** El total impreso: las líneas deben sumarlo al centavo. */
  total: string;
  localidadId: string | null;
  condicion: CondicionDeVenta;
}

export const facturaVacia = (tipoDte: TipoDeFactura | '' = ''): FacturaEnEdicion => ({
  tipoDte,
  serie: '',
  numero: '',
  autorizacion: '',
  fechaDeEmision: '',
  total: '',
  localidadId: null,
  condicion: 'contado',
});

export interface LineaEnFactura {
  /** Para distinguir filas: un producto puede ir en más de un renglón de la factura. */
  clave: number;
  productoId: string | null;
  cantidad: string;
  precio: string;
  /** En quetzales, como lo dice la factura; vacío es sin descuento. */
  descuento: string;
  lotes: EleccionDeLotes[];
  /** Lo elegido para todo el renglón, si se hace al momento. */
  preparados?: Preparado[];
}

export const lineaVacia = (clave: number): LineaEnFactura => ({
  clave,
  productoId: null,
  cantidad: '',
  precio: '',
  descuento: '',
  lotes: [],
});

/** La línea como la entienden los cálculos del carrito: los mismos redondeos que el mostrador y el servidor. */
export const comoCarrito = (linea: LineaEnFactura, nombre: string): LineaDelCarrito => ({
  productoId: linea.productoId ?? '',
  nombre,
  precioEnCentavos: aCentavos(linea.precio) ?? 0,
  cantidad: linea.cantidad,
  descuento: linea.descuento.trim() ? { tipo: 'monto', valor: linea.descuento } : null,
  lotes: linea.lotes,
  ...(linea.preparados ? { preparados: linea.preparados } : {}),
});

/** La misma forma que exige el servidor. Cada certificador genera el suyo: no se exige versión ni variante. */
const PATRON_DE_AUTORIZACION = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Qué le falta a la autorización escrita o pegada; vacía no dice nada. */
export function errorDeAutorizacion(texto: string): string | null {
  const limpio = texto.trim();
  if (!limpio || PATRON_DE_AUTORIZACION.test(limpio)) return null;
  return 'La autorización no es válida: son 36 caracteres (letras de la A a la F, números y 4 guiones). Compárela con la factura, carácter por carácter.';
}

export interface Cuadre {
  cuadra: boolean;
  /** Total impreso menos lo que suman las líneas, en centavos; nulo mientras no se pueda comparar. */
  diferencia: number | null;
}

export function cuadreDeLaFactura(totalImpreso: string, totales: TotalesDelCarrito): Cuadre {
  const impreso = aCentavos(totalImpreso);
  if (impreso === null || totales.porRevisar) return { cuadra: false, diferencia: null };
  return { cuadra: impreso === totales.total, diferencia: impreso - totales.total };
}

const DATOS_OBLIGATORIOS: [keyof FacturaEnEdicion, string][] = [
  ['tipoDte', 'el tipo que trae impreso la factura'],
  ['serie', 'la serie'],
  ['numero', 'el número'],
  ['autorizacion', 'la autorización'],
  ['fechaDeEmision', 'la fecha de emisión'],
  ['total', 'el total de la factura'],
  ['localidadId', 'la localidad'],
];

/** Lo primero que falta de la factura. */
export function problemaDeLosDatos(factura: FacturaEnEdicion): string | null {
  const falta = DATOS_OBLIGATORIOS.find(([campo]) => !String(factura[campo] ?? '').trim());
  if (falta) return `Escriba ${falta[1]}.`;
  return errorDeAutorizacion(factura.autorizacion) ?? errorDeMonto(factura.total);
}

function problemaDeLasLineas(lineas: readonly LineaEnFactura[], carrito: readonly LineaDelCarrito[]): string | null {
  if (lineas.some((linea) => !linea.productoId)) return 'Elija el producto de cada renglón.';
  const sinPrecio = carrito.find((linea) => linea.precioEnCentavos <= 0);
  if (sinPrecio) return `Escriba el precio de «${sinPrecio.nombre}».`;
  return lineas.length === 0 ? 'Agregue los productos de la factura.' : problemaDelCarrito(carrito);
}

export interface PorRevisar {
  factura: FacturaEnEdicion;
  lineas: readonly LineaEnFactura[];
  carrito: readonly LineaDelCarrito[];
  conCliente: boolean;
}

/** Qué corregir antes de registrar, en el orden de la pantalla; `null` si la factura está completa y cuadra. */
export function problemaDeLaFactura({ factura, lineas, carrito, conCliente }: PorRevisar): string | null {
  const antes =
    problemaDeLosDatos(factura) ??
    (conCliente ? null : 'Elija el cliente de la factura.') ??
    problemaDeLasLineas(lineas, carrito);
  if (antes) return antes;
  if (esCambiaria(factura.tipoDte) && factura.condicion === 'contado') {
    return 'La factura cambiaria solo se registra al crédito o mixta.';
  }
  return cuadreDeLaFactura(factura.total, totalesDelCarrito(carrito)).cuadra
    ? null
    : 'Las líneas no suman el total de la factura: revise cantidades, precios y descuentos.';
}

/** Lo que se manda: lo común de la venta más la factura y el precio de cada renglón. */
export function ventaConFactura(
  venta: VentaPedida,
  factura: FacturaEnEdicion,
  lineas: readonly LineaEnFactura[],
): Omit<VentaConFacturaPedida, 'tipoConfirmado'> {
  const { cajaId, claveDeIdempotencia, clienteId, pagos } = venta;
  return {
    ...{ cajaId, claveDeIdempotencia, pagos, clienteId: clienteId ?? '' },
    tipoDte: factura.tipoDte as TipoDeFactura,
    serie: factura.serie.trim(),
    numero: factura.numero.trim(),
    autorizacion: factura.autorizacion.trim(),
    fechaDeEmision: factura.fechaDeEmision,
    total: sinMiles(factura.total).trim(),
    localidadId: factura.localidadId ?? '',
    condicion: factura.condicion,
    lineas: venta.lineas.map((linea, i) => ({ ...linea, precioUnitario: sinMiles(lineas[i]!.precio).trim() })),
    autorizacionDeLimiteId: venta.autorizacionDeLimiteId ?? null,
    autorizacionDeCobroDirectoId: venta.autorizacionDeCobroDirectoId ?? null,
  };
}

export interface ResumenDeRegistro {
  factura: FacturaEnEdicion;
  cliente: string;
  /** Los renglones que sacan algo de bodega; los de servicios no cuentan. */
  renglones: number;
  total: number;
  pagado: number;
  enMonto: (texto: string) => string;
  /** Hay ventas anotadas sin factura que pueden ser las de esta. */
  puedeEstarAnotada?: boolean;
}

const SI_YA_ESTABA_ANOTADA =
  ' Si es una venta que ya estaba anotada, se lo preguntamos antes de guardar y no se repiten la salida de bodega ' +
  'ni el cobro.';

/** Lo que va a pasar al registrar, para confirmarlo de un vistazo. */
export function resumenDelRegistro(resumen: ResumenDeRegistro): string {
  const { factura, cliente, renglones, total, pagado, enMonto } = resumen;
  const monto = (centavos: number) => enMonto(centavosATexto(centavos));
  const debe = total - pagado;
  const dinero = [
    pagado > 0 ? `se anota cobrado ${monto(pagado)}` : '',
    debe > 0 ? `queda debiendo ${monto(debe)}` : '',
  ].filter(Boolean);
  const efectos = `la factura queda anotada para el IVA y ${dinero.join(' y ')}.`;
  return (
    `Factura ${factura.tipoDte} ${factura.serie.trim()}-${factura.numero.trim()} de ${cliente} por ${monto(total)}. ` +
    (renglones > 0 ? `${salidaDeBodega(renglones)}, ${efectos}` : efectos.charAt(0).toUpperCase() + efectos.slice(1)) +
    (resumen.puedeEstarAnotada ? SI_YA_ESTABA_ANOTADA : '')
  );
}

const salidaDeBodega = (renglones: number): string =>
  `Se descargan de bodega los productos que llevan existencia (${renglones === 1 ? '1 renglón' : `${renglones} renglones`})`;

/** Cuántos renglones sacan algo de bodega, por existencia o por receta. */
export function renglonesQueDescargan(
  lineas: readonly { productoId: string | null }[],
  productos: readonly { id: string; descarga: string }[],
): number {
  const descargan = new Set(productos.filter((p) => p.descarga !== 'ninguna').map((p) => p.id));
  return lineas.filter((linea) => descargan.has(linea.productoId ?? '')).length;
}

/**
 * El monto de la única fila de pago cuando cambia el total: lo sigue mientras no se haya escrito otra cosa.
 * `null`: se deja como está.
 */
export function montoQueSigueAlTotal(escrito: string, anterior: number, nuevo: number): string | null {
  const actual = aCentavos(escrito);
  if (escrito.trim() && actual !== anterior) return null;
  return nuevo > 0 ? centavosATexto(nuevo) : '';
}
