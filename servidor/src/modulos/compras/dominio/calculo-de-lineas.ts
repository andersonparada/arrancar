import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { costoDelPrecioEscrito, type SituacionFiscal } from '../../core/compartido/dominio/iva-estimado-de-compra.js';
import { OrdenInvalida } from './errores.js';
import { LARGO_DE_LA_DESCRIPCION, MAXIMO_DE_LINEAS, type LineaDeOrden, type LineaPedida } from './linea-de-orden.js';

/** El mayor monto de `numeric(14,2)`, en centavos. */
const MAXIMO_EN_CENTAVOS = 99_999_999_999_999n;

/** El IDP de una línea con combustible, según la vigencia del día. */
export interface IdpDeLinea {
  idpCentavos: number;
  ivaExento: boolean;
}

export interface DatosDelCalculo {
  fiscal: SituacionFiscal;
  /** Uno por cada línea con combustible, en el orden de las líneas. */
  combustibles: readonly IdpDeLinea[];
}

/** Un decimal de texto como entero escalado: `'1.5'` con 4 decimales es `15000n`. */
function escalado(texto: string, decimales: number): bigint {
  const [enteros = '0', fraccion = ''] = texto.split('.');
  return BigInt(enteros + fraccion.padEnd(decimales, '0').slice(0, decimales));
}

/** Cantidad (4 decimales) por precio (6 decimales), en centavos y redondeado una vez. */
function cantidadPorPrecio(cantidad: string, precio: string): bigint {
  const CENTAVO = 100_000_000n;
  return (escalado(cantidad, 4) * escalado(precio, 6) + CENTAVO / 2n) / CENTAVO;
}

function exigirDestinoCoherente(linea: LineaPedida): void {
  const esDeBodega = linea.destinoDelCosto === 'inventario' || linea.articuloId !== null || linea.combustible !== null;
  if (linea.tipo === 'servicio' && esDeBodega)
    throw new OrdenInvalida('Un servicio no lleva producto, combustible ni entra a bodega.');
}

function exigirLineaValida(linea: LineaPedida): void {
  const descripcion = linea.descripcion.trim();
  if (!descripcion || descripcion.length > LARGO_DE_LA_DESCRIPCION)
    throw new OrdenInvalida(`Describa lo que pide, hasta ${LARGO_DE_LA_DESCRIPCION} caracteres.`);
  if (escalado(linea.cantidad, 4) <= 0n || linea.cantidad.startsWith('-'))
    throw new OrdenInvalida('La cantidad debe ser mayor que cero.');
  if (linea.precioUnitario !== null && linea.montoEstimado !== null)
    throw new OrdenInvalida('Escriba el precio pactado o un monto estimado, no los dos.');
  const escritos = [linea.precioUnitario, linea.montoEstimado].filter((valor) => valor !== null);
  if (escritos.some((valor) => valor.startsWith('-') || escalado(valor, 6) <= 0n))
    throw new OrdenInvalida('El precio debe ser mayor que cero.');
  exigirDestinoCoherente(linea);
}

/** Lo escrito de la línea, en centavos: cantidad por precio, o el estimado. */
function montoEscrito(linea: LineaPedida): bigint {
  if (linea.precioUnitario !== null) return cantidadPorPrecio(linea.cantidad, linea.precioUnitario);
  return linea.montoEstimado === null ? 0n : BigInt(aCentavos(linea.montoEstimado));
}

/** El IDP solo cuenta cuando hay un precio del que sacarlo. */
function idpDe(monto: bigint, combustible: IdpDeLinea | null): bigint {
  const idp = monto === 0n ? 0n : BigInt(combustible?.idpCentavos ?? 0);
  if (idp > 0n && idp >= monto)
    throw new OrdenInvalida('El IDP de los galones es mayor que el precio: revise los dos.');
  return idp;
}

function totales(linea: LineaPedida, combustible: IdpDeLinea | null, fiscal: SituacionFiscal) {
  const monto = montoEscrito(linea);
  const precio = {
    monto,
    precioConIva: linea.precioConIva,
    idp: idpDe(monto, combustible),
    ivaExento: linea.exento || (combustible?.ivaExento ?? false),
  };
  const { costo, ivaEstimado, tratamiento } = costoDelPrecioEscrito(precio, fiscal);
  // Con el precio sin IVA, el total es el costo más el IVA acreditable, que no va en él.
  const total = linea.precioConIva ? monto : costo + ivaEstimado;
  if (total > MAXIMO_EN_CENTAVOS) throw new OrdenInvalida('El total de la línea es demasiado grande.');
  return { total: Number(total), costo: Number(costo), tratamientoDeIva: tratamiento };
}

/** Las líneas de una orden con su total y su costo estimados según el régimen de la empresa y del proveedor. */
export function calcularLineasDeOrden(pedidas: readonly LineaPedida[], datos: DatosDelCalculo): LineaDeOrden[] {
  if (pedidas.length === 0 || pedidas.length > MAXIMO_DE_LINEAS)
    throw new OrdenInvalida(`La orden lleva de 1 a ${MAXIMO_DE_LINEAS} líneas.`);
  pedidas.forEach(exigirLineaValida);
  const combustibles = [...datos.combustibles];
  return pedidas.map((linea, indice) => {
    const combustible = linea.combustible ? (combustibles.shift() ?? null) : null;
    return {
      ...linea,
      ...totales(linea, combustible, datos.fiscal),
      id: Identificador.nuevo().valor,
      descripcion: linea.descripcion.trim(),
      numero: indice + 1,
      cantidadCerrada: '0',
      motivoDeCierre: null,
    };
  });
}
