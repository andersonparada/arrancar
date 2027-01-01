/** En qué estaba cada venta a la fecha de corte: si seguía sin factura, cuánto IVA le quedaba y por qué. */
import { fechaEnPalabras } from '../../../../core/compartido/dominio/fecha-en-palabras.js';
import { sinIvaPorLlave } from '../../../../core/compartido/dominio/iva-de-la-factura.js';
import { suma } from '../reporte.js';
import { quedoEnError, vigencia, vigenteAl, type LibroDeContabilidad, type Vigencia } from './en-contabilidad.js';
import type { DevolucionParaElIva, FacturaDeLaVenta, VentaSinFacturaLeida } from './tipos.js';

export interface Corte {
  libro: LibroDeContabilidad;
  hasta: string;
}

const primera = (...fechas: (string | null)[]): string | null =>
  fechas.filter((fecha): fecha is string => fecha !== null).sort()[0] ?? null;

/** La que espera su certificación cuenta desde su ajuste de fin de mes (si lo tiene) hasta certificarse o anularse. */
function vigenciaDeLaVenta(venta: VentaSinFacturaLeida, libro: LibroDeContabilidad): Vigencia {
  const delDocumento = {
    alta: venta.ajustada ?? venta.entregada,
    baja: primera(venta.certificada?.fecha ?? null, venta.anulada),
  };
  return vigencia(libro, { id: venta.id, signo: 1 }, delDocumento);
}

const vigenciaDeLaFactura = (factura: FacturaDeLaVenta, libro: LibroDeContabilidad): Vigencia =>
  vigencia(libro, { id: factura.documentoId, signo: -1 }, { alta: factura.fecha, baja: factura.anulada });

const facturadaAl = (venta: VentaSinFacturaLeida, { libro, hasta }: Corte): boolean =>
  venta.facturas.some(
    (factura) => !quedoEnError(libro, factura.documentoId) && vigenteAl(vigenciaDeLaFactura(factura, libro), hasta),
  );

/** Estaba vendida, sin anular ni certificar, y sin factura ligada. */
export const seguiaSinFactura = (venta: VentaSinFacturaLeida, corte: Corte): boolean =>
  vigenteAl(vigenciaDeLaVenta(venta, corte.libro), corte.hasta) && !facturadaAl(venta, corte);

export const devolucionesAl = (venta: VentaSinFacturaLeida, { libro, hasta }: Corte): DevolucionParaElIva[] =>
  venta.devoluciones.filter(({ id, fecha, anulada }) =>
    vigenteAl(vigencia(libro, { id, signo: -1 }, { alta: fecha, baja: anulada }), hasta),
  );

export const devueltoAl = (venta: VentaSinFacturaLeida, corte: Corte): number =>
  suma(devolucionesAl(venta, corte), ({ totalCentavos }) => totalCentavos);

const ivaDe = (montos: readonly { totalCentavos: number; gravado: boolean }[]): number =>
  sinIvaPorLlave(montos.map((monto) => ({ ...monto, llave: null }))).ivaCentavos;

/** El mismo cálculo de la factura; la línea del combo no cuenta, que repite la de sus componentes. */
export const ivaDeLaVenta = ({ lineas }: VentaSinFacturaLeida): number =>
  ivaDe(
    lineas
      .filter(({ tipo }) => tipo !== 'combo')
      .map(({ totalCentavos, claseFiscal }) => ({ totalCentavos, gravado: claseFiscal === 'gravada' })),
  );

/** Solo la de una venta sin factura, con nota o sin ella por regularizar, baja el IVA pendiente. */
export const rebajaElIva = (venta: VentaSinFacturaLeida, devolucion: DevolucionParaElIva): boolean =>
  venta.clase === 'control' && !devolucion.porRegularizar;

export function ivaRebajado(venta: VentaSinFacturaLeida, devoluciones: readonly DevolucionParaElIva[]): number {
  const gravadas = new Set(venta.lineas.filter((l) => l.claseFiscal === 'gravada').map(({ id }) => id));
  return suma(
    devoluciones.filter((devolucion) => rebajaElIva(venta, devolucion)),
    ({ filas }) =>
      filas.every(({ ivaCentavos }) => ivaCentavos !== null)
        ? suma(filas, ({ ivaCentavos }) => ivaCentavos!)
        : ivaDe(filas.map((f) => ({ totalCentavos: f.montoCentavos, gravado: gravadas.has(f.lineaId) }))),
  );
}

export interface EstadoAlCorte {
  estado: string;
  factura: FacturaDeLaVenta | null;
}

const conFactura = (estado: string, factura: FacturaDeLaVenta): EstadoAlCorte => ({ estado, factura });

const facturadaDespues = (factura: FacturaDeLaVenta): EstadoAlCorte =>
  conFactura(`Facturada después: ${factura.factura} del ${fechaEnPalabras(factura.fecha)}`, factura);

/** El estado según sus facturas; nulo si ninguna dice nada a esa fecha. */
function porSuFactura(venta: VentaSinFacturaLeida, { libro, hasta }: Corte): EstadoAlCorte | null {
  const vivas = venta.facturas.filter(({ anulada }) => anulada === null);
  const conError = vivas.find((f) => quedoEnError(libro, f.documentoId) && f.fecha <= hasta);
  if (conError) return conFactura('Su factura tiene un error en Contabilidad', conError);
  const despues = vivas.find((f) => vigenciaDeLaFactura(f, libro).alta > hasta);
  if (despues) return facturadaDespues(despues);
  const anulada = venta.facturas.find((f) => (vigenciaDeLaFactura(f, libro).baja ?? '9999') <= hasta);
  return anulada ? conFactura('Factura anulada', anulada) : null;
}

export function estadoAlCorte(venta: VentaSinFacturaLeida, corte: Corte): EstadoAlCorte {
  // La certificada que sigue pendiente al corte se certificó después de él.
  if (venta.certificada) return facturadaDespues(venta.certificada);
  const porFactura = porSuFactura(venta, corte);
  if (porFactura) return porFactura;
  const falta = venta.motivoDeControl === 'fel_externa' ? 'Falta registrar su factura' : 'Sin factura';
  return { estado: venta.clase === 'formal' ? 'Falta certificar' : falta, factura: null };
}
