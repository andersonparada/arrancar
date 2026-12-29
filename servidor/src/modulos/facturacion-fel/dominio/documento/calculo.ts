import { ivaDeLaLineaEnMillonesimas } from '../../../core/compartido/dominio/iva-de-la-factura.js';
import type { DocumentoNeutral, LineaDeDocumento } from '../../../core/contratos/facturacion-fel.contratos.js';
import { DECIMALES, UNIDAD_GRAVABLE } from '../catalogo-de-la-sat/nucleo.js';
import { CATALOGO_DE_TIPOS, type TipoDeDteEmitible } from '../catalogo-de-la-sat/tipos-de-dte.js';
import { aEscala, deEscala, dividirRedondeando, potencia } from './decimales.js';

const MICRO = DECIMALES.impuesto;
const CENTAVOS = 2;
const PRECISION = DECIMALES.precioUnitarioAjustado;

export interface ImpuestoDeLinea {
  codigoDeUnidad: number;
  montoGravable: string;
  montoImpuesto: string;
  /** El impuesto en millonésimas de quetzal, para sumar exacto. */
  impuesto: bigint;
}

export interface LineaCalculada {
  cantidad: string;
  precioUnitario: string;
  precio: string;
  descuento: string;
  total: string;
  impuesto: ImpuestoDeLinea | null;
}

export interface DocumentoCalculado {
  lineas: LineaCalculada[];
  granTotal: string;
  /** `null` si el tipo no lleva impuestos. */
  totalDeIva: string | null;
  /** El IVA que pasa al libro: se redondea una sola vez; la base es el total menos esto. */
  ivaDelLibroCentavos: number;
}

export const deCentavosDecimales = (centavos: number) => deEscala(BigInt(centavos), CENTAVOS);

/** Si cantidad × precio no da lo cobrado justo, el precio unitario es lo cobrado ÷ cantidad, con 10 decimales. */
function precioUnitario(linea: LineaDeDocumento, precioCentavos: bigint): string {
  const cantidad = aEscala(linea.cantidad, PRECISION)!;
  const escrito = aEscala(linea.precioUnitario, PRECISION)!;
  const justo = cantidad * escrito === precioCentavos * potencia(2 * PRECISION - CENTAVOS);
  const exacto = justo ? escrito : dividirRedondeando(precioCentavos * potencia(2 * PRECISION - CENTAVOS), cantidad);
  return deEscala(exacto, PRECISION, CENTAVOS);
}

/** Gravable = total ÷ 1.12 a 6 decimales; el IVA es la diferencia, así que suman exacto. */
function impuestoDe(linea: LineaDeDocumento): ImpuestoDeLinea {
  const total = BigInt(linea.totalCentavos) * potencia(MICRO - CENTAVOS);
  const gravada = linea.claseFiscal === 'gravada';
  const gravable = gravada ? total - ivaDeLaLineaEnMillonesimas(linea.totalCentavos) : total;
  return {
    codigoDeUnidad: gravada ? UNIDAD_GRAVABLE.conTarifa : UNIDAD_GRAVABLE.sinTarifa,
    montoGravable: deEscala(gravable, MICRO),
    montoImpuesto: deEscala(total - gravable, MICRO),
    impuesto: total - gravable,
  };
}

function lineaCalculada(linea: LineaDeDocumento, conImpuesto: boolean): LineaCalculada {
  const precio = linea.totalCentavos + linea.descuentoCentavos;
  return {
    cantidad: deEscala(aEscala(linea.cantidad, PRECISION)!, PRECISION, 0),
    precioUnitario: precioUnitario(linea, BigInt(precio)),
    precio: deCentavosDecimales(precio),
    descuento: deCentavosDecimales(linea.descuentoCentavos),
    total: deCentavosDecimales(linea.totalCentavos),
    impuesto: conImpuesto ? impuestoDe(linea) : null,
  };
}

/** Si el XML lleva impuestos: lo dice el tipo, y en las notas, el de la factura que corrigen. */
export function llevaImpuestos(documento: DocumentoNeutral): boolean {
  const { iva } = CATALOGO_DE_TIPOS[documento.tipoDte as TipoDeDteEmitible][0]!;
  if (iva !== 'el_de_la_factura') return iva === 'unidad_gravable';
  const origen = documento.notaSobre?.tipoDte as TipoDeDteEmitible;
  return CATALOGO_DE_TIPOS[origen]?.[0]!.iva === 'unidad_gravable';
}

/** Calcula un documento ya validado. */
export function calcularDocumento(documento: DocumentoNeutral): DocumentoCalculado {
  const conImpuesto = llevaImpuestos(documento);
  const lineas = documento.lineas.map((linea) => lineaCalculada(linea, conImpuesto));
  const iva = lineas.reduce((suma, linea) => suma + (linea.impuesto?.impuesto ?? 0n), 0n);
  return {
    lineas,
    granTotal: deCentavosDecimales(documento.totalCentavos),
    totalDeIva: conImpuesto ? deEscala(iva, MICRO) : null,
    ivaDelLibroCentavos: Number(dividirRedondeando(iva, potencia(MICRO - CENTAVOS))),
  };
}
