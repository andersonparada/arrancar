import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { ClaseFiscalDeProducto } from './producto.js';
import type {
  AbonoDeDocumento,
  DocumentoNeutral,
  LineaDeDocumento,
} from '../../core/contratos/facturacion-fel.contratos.js';

export class LineaNoFacturable extends ReglaDeNegocioInfringida {
  readonly codigo = 'linea_no_facturable';
}

/** Una línea guardada de la venta, con los montos en centavos. */
export interface LineaPorCertificar {
  /** La línea de la venta, para devolver de ella. */
  lineaId?: string;
  tipo: string;
  descripcion: string;
  /** Con hasta cuatro decimales. */
  cantidad: string;
  precioUnitarioCentavos: number;
  descuentoCentavos: number;
  totalCentavos: number;
  claseFiscal: ClaseFiscalDeProducto;
  escenarioDeExencion: number | null;
  conceptoDeIngresoId: string | null;
}

const DIEZMILESIMAS = 10_000n;
const DECIMALES_DEL_PRECIO = 10n ** 10n;

const enDiezmilesimas = (cantidad: string): bigint => {
  const [entero = '0', fraccion = ''] = cantidad.split('.');
  return BigInt(entero) * DIEZMILESIMAS + BigInt(fraccion.padEnd(4, '0').slice(0, 4));
};

/** Centavos como quetzales con diez decimales, redondeando la mitad hacia arriba. */
function conDiezDecimales(numerador: bigint, divisor: bigint): string {
  const escalado = (numerador * DECIMALES_DEL_PRECIO * 2n + divisor) / (divisor * 2n);
  const texto = escalado.toString().padStart(11, '0');
  return `${texto.slice(0, -10)}.${texto.slice(-10)}`;
}

/**
 * N6: si cantidad por precio no da lo cobrado (componente de combo, menú repartido), la factura lleva el total entre
 * la cantidad, con diez decimales, para que diga lo mismo que se cobró.
 */
export function precioUnitarioDeLaLinea(linea: LineaPorCertificar): string {
  const unidades = enDiezmilesimas(linea.cantidad);
  const bruto = BigInt(linea.totalCentavos + linea.descuentoCentavos);
  const diferencia = unidades * BigInt(linea.precioUnitarioCentavos) - bruto * DIEZMILESIMAS;
  if (diferencia < DIEZMILESIMAS && -diferencia < DIEZMILESIMAS) {
    return (linea.precioUnitarioCentavos / 100).toFixed(2);
  }
  return conDiezDecimales(bruto * DIEZMILESIMAS, unidades * 100n);
}

/** En un combo se factura lo que lo compone, que lleva la clase fiscal y el concepto. */
export const lineasFacturables = (lineas: readonly LineaPorCertificar[]): LineaPorCertificar[] =>
  lineas.filter((linea) => linea.tipo !== 'combo');

/** «10.0000» queda en «10» y «2.5000» en «2.5»; los ceros de un entero no se tocan. */
const sinCerosDeSobra = (cantidad: string) => (cantidad.includes('.') ? cantidad.replace(/\.?0+$/, '') : cantidad);

export const aLineaDeDocumento = (linea: LineaPorCertificar): LineaDeDocumento => ({
  clase: linea.tipo === 'servicio' ? 'servicio' : 'bien',
  descripcion: linea.descripcion,
  unidad: 'UND',
  cantidad: sinCerosDeSobra(linea.cantidad),
  precioUnitario: precioUnitarioDeLaLinea(linea),
  descuentoCentavos: linea.descuentoCentavos,
  totalCentavos: linea.totalCentavos,
  claseFiscal: linea.claseFiscal,
  escenarioDeExencion: linea.escenarioDeExencion,
});

/** La cambiaria lleva como único abono lo que queda por cobrar. */
export const abonosDeLaCambiaria = (porCobrarCentavos: number, venceEl: string): AbonoDeDocumento[] =>
  porCobrarCentavos > 0 ? [{ numero: 1, venceEl, montoCentavos: porCobrarCentavos }] : [];

/** `aaaa-mm-ddThh:mm:ss-06:00`: el día de emisión con la hora de Guatemala del momento. */
export function emitidoEn(fecha: string, ahora: Date): string {
  const hora = new Date(ahora.getTime() - 6 * 60 * 60 * 1000).toISOString().slice(11, 19);
  return `${fecha}T${hora}-06:00`;
}

export function documentoDeLaVenta(
  datos: Omit<DocumentoNeutral, 'lineas' | 'totalCentavos' | 'fechaDeEntrega' | 'notaSobre'> & {
    lineas: readonly LineaPorCertificar[];
  },
): DocumentoNeutral {
  const lineas = lineasFacturables(datos.lineas).map(aLineaDeDocumento);
  const totalCentavos = lineas.reduce((suma, linea) => suma + linea.totalCentavos, 0);
  return { ...datos, lineas, totalCentavos, fechaDeEntrega: null, notaSobre: null };
}
