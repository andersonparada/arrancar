import type { EstadoDeOrden } from './orden.js';

/** Lo que se necesita de una orden para escribirla; los montos, como texto, nulos si no se muestran. */
export interface OrdenPorEscribir {
  numero: number | null;
  anioDeNumero: number | null;
  estado: EstadoDeOrden;
  version: number;
  proveedorNombre: string;
  fechaEsperada: string | null;
  moneda: string;
  totalConIva: string | null;
  condiciones: string | null;
  observaciones: string | null;
  lineas: readonly {
    descripcion: string;
    cantidad: string;
    unidadNombre: string | null;
    precioUnitario: string | null;
    precioConIva?: boolean;
    exento?: boolean;
  }[];
}

/** «12-2027»; si la empresa no reinicia la numeración cada año (año 0), solo «12». */
export function numeroDeOrden({ numero, anioDeNumero }: Pick<OrdenPorEscribir, 'numero' | 'anioDeNumero'>): string {
  if (numero === null) return 'sin número';
  return anioDeNumero ? `${numero}-${anioDeNumero}` : String(numero);
}

/** La marca que lleva el papel de lo que no es una orden en firme; nula si está vigente. */
export function marcaDelPapel(estado: EstadoDeOrden): string | null {
  const marcas: Record<EstadoDeOrden, string | null> = {
    borrador: 'SIN AUTORIZAR',
    por_autorizar: 'SIN AUTORIZAR',
    vigente: null,
    cerrada: 'CERRADA: ya no se espera nada más',
    anulada: 'ANULADA',
  };
  return marcas[estado];
}

export const nombreDelPdf = (orden: Pick<OrdenPorEscribir, 'numero' | 'anioDeNumero'>): string =>
  orden.numero === null ? 'orden-de-compra-borrador.pdf' : `orden-de-compra-${numeroDeOrden(orden)}.pdf`;

/** «40» o «2.5»: sin ceros de relleno y con separador de miles. */
export function cantidadEscrita(cantidad: string): string {
  const [enteros = '0', fraccion = ''] = cantidad.split('.');
  const miles = enteros.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const decimales = fraccion.replace(/0+$/, '');
  return decimales ? `${miles}.${decimales}` : miles;
}

export function dineroEscrito(monto: string, moneda: string): string {
  const [enteros = '0', fraccion = ''] = monto.split('.');
  const miles = enteros.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const decimales = fraccion.replace(/0+$/, '').padEnd(2, '0');
  return `${moneda === 'GTQ' ? 'Q' : `${moneda} `}${miles}.${decimales}`;
}

export const fechaEscrita = (fecha: string): string => fecha.split('-').reverse().join('/');

type Renglon = OrdenPorEscribir['lineas'][number];

/** Un precio sin IVA se dice: si no, el proveedor entiende que ya lo trae. */
export const masIva = ({ precioConIva, exento }: Pick<Renglon, 'precioConIva' | 'exento'>): boolean =>
  precioConIva === false && !exento;

/** «40 Quintal de Urea (Q280.00 c/u)». */
export function renglonDe(linea: OrdenPorEscribir['lineas'][number], moneda: string): string {
  const cantidad = cantidadEscrita(linea.cantidad);
  const que = linea.unidadNombre
    ? `${cantidad} ${linea.unidadNombre} de ${linea.descripcion}`
    : `${cantidad} × ${linea.descripcion}`;
  if (!linea.precioUnitario) return que;
  const iva = masIva(linea) ? ' más IVA' : '';
  return `${que} (${dineroEscrito(linea.precioUnitario, moneda)} c/u${iva})`;
}

const PRECIO_POR_CONFIRMAR = 'precio por confirmar';

/**
 * El total que se le puede decir al proveedor: solo si todas las líneas tienen precio pactado. El monto que calcula el
 * comprador es un estimado interno y nunca sale en el mensaje ni en el papel.
 */
export function totalPactado({ totalConIva, lineas }: Pick<OrdenPorEscribir, 'totalConIva' | 'lineas'>): string | null {
  const todasConPrecio = lineas.every((linea) => linea.precioUnitario !== null);
  return todasConPrecio && Number(totalConIva ?? 0) > 0 ? totalConIva : null;
}

/** El renglón del mensaje; quien ve precios lee también cuál no está pactado. */
function renglonDelMensaje(linea: OrdenPorEscribir['lineas'][number], orden: OrdenPorEscribir): string {
  const renglon = `- ${renglonDe(linea, orden.moneda)}`;
  const sinPactar = orden.totalConIva !== null && linea.precioUnitario === null;
  return sinPactar ? `${renglon} (${PRECIO_POR_CONFIRMAR})` : renglon;
}

/** El mensaje que se manda por WhatsApp o se copia. */
export function textoDeLaOrden(empresa: string, orden: OrdenPorEscribir): string {
  const total = totalPactado(orden);
  return [
    `Orden de compra ${numeroDeOrden(orden)} de ${empresa}`,
    orden.version > 1 ? `Versión ${orden.version}: reemplaza la anterior.` : null,
    `Para: ${orden.proveedorNombre}`,
    ...orden.lineas.map((linea) => renglonDelMensaje(linea, orden)),
    total ? `Total: ${dineroEscrito(total, orden.moneda)}` : null,
    orden.fechaEsperada ? `Lo esperamos el ${fechaEscrita(orden.fechaEsperada)}.` : null,
    orden.condiciones,
    orden.observaciones,
  ]
    .filter((linea): linea is string => !!linea)
    .join('\n');
}
