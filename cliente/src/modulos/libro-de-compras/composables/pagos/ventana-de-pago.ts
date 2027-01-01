import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ImpuestoRetenido, PagoDeCompra, PagosDeUnDocumento } from '../../servicios/pagos.api';
import { ACCIONES_DEL_PAGO, FORMAS } from '../../textos-de-compras-pagadas';
import type { DatosDeLaFactura } from './datos-de-la-factura';
import { edicionDePagoVacia, pendientesDeLosDatos, type EdicionDePago } from './edicion-de-pago';

export type AccionDePago = 'yaSePago' | 'aclarar' | 'devolvio' | 'corregir' | 'quitar';

export interface VentanaDePago {
  abierta: boolean;
  accion: AccionDePago;
  /** El pago que se aclara, corrige o quita. */
  pago: PagoDeCompra | null;
  edicion: EdicionDePago;
  motivo: string;
}

export const ventanaCerrada = (): VentanaDePago => ({
  abierta: false,
  accion: 'yaSePago',
  pago: null,
  edicion: edicionDePagoVacia(),
  motivo: '',
});

/** Qué retenciones suman lo que quedó sin practicar (para reabrirlas al corregir). */
function noPracticadas(monto: number, retenciones: DatosDeLaFactura['retenciones']): ImpuestoRetenido[] {
  const centavos = (n: number) => Math.round(n * 100);
  const una = retenciones.find((r) => centavos(r.monto) === centavos(monto));
  return una ? [una.impuesto] : retenciones.map((r) => r.impuesto);
}

/** El formulario de «Corregir» empieza con lo que ya dice el pago. */
export function edicionDesdePago(pago: PagoDeCompra, retenciones: DatosDeLaFactura['retenciones']): EdicionDePago {
  const noRetenido = Number(pago.retencionNoPracticada);
  return edicionDePagoVacia({
    forma: pago.forma === 'contador' ? null : pago.forma,
    fecha: pago.fecha,
    movimientoBancarioId: pago.movimientoBancarioId,
    observacion: pago.observacion ?? '',
    noRetuve: noRetenido > 0,
    sinRetener: noRetenido > 0 ? noPracticadas(noRetenido, retenciones) : [],
    tratoDeLaRetencion: pago.tratoDeLaRetencion,
  });
}

export function abrirVentana(
  accion: AccionDePago,
  pago: PagoDeCompra | null,
  factura: Pick<DatosDeLaFactura, 'retenciones'> & { fechaEmision?: string },
): VentanaDePago {
  // «Ya se pagó» propone el día de la factura; lo demás queda como estaba o vacío (hoy).
  const propuesta = edicionDePagoVacia(accion === 'yaSePago' ? { fecha: factura.fechaEmision ?? '' } : {});
  const edicion = accion === 'corregir' && pago ? edicionDesdePago(pago, factura.retenciones) : propuesta;
  return { abierta: true, accion, pago, edicion, motivo: '' };
}

export const esDevolucion = ({ accion, pago }: VentanaDePago): boolean =>
  accion === 'devolvio' || (accion !== 'yaSePago' && pago?.sentido === 'devolucion');

export const pideMotivo = ({ accion, edicion }: VentanaDePago): boolean =>
  accion === 'corregir' || accion === 'quitar' || (accion === 'aclarar' && edicion.forma === 'contador');

export const tituloDeLaVentana = (ventana: VentanaDePago): string => ACCIONES_DEL_PAGO[ventana.accion];

const describir = (pago: PagoDeCompra): string =>
  `${formatearMonto(pago.monto)} del ${formatearFecha(pago.fecha)} (${FORMAS[pago.forma].toLowerCase()})`;

/** Lo que va a pasar, dicho antes de confirmar. */
export function resumenDeLaVentana(ventana: VentanaDePago, actual: PagosDeUnDocumento): string {
  const { accion, pago } = ventana;
  if (accion === 'yaSePago') return `Falta por pagar ${formatearMonto(actual.saldo)}.`;
  if (accion === 'devolvio') return `El proveedor le debe ${formatearMonto(-Number(actual.saldo))}.`;
  if (!pago) return '';
  if (accion === 'quitar') return `Se quita ${describir(pago)}. La factura vuelve a deber ese dinero.`;
  if (accion === 'aclarar') return `Se aclara con qué se pagaron ${describir(pago)}. El día no cambia.`;
  return `Se cambia ${describir(pago)}. Queda el historial con su motivo.`;
}

/** Lo que falta para poder confirmar. */
export function pendientesDeLaVentana(
  ventana: VentanaDePago,
  conBancos: boolean,
  retenidos: ImpuestoRetenido[],
): string[] {
  const motivo = pideMotivo(ventana) && !ventana.motivo.trim() ? ['escribir el motivo'] : [];
  if (ventana.accion === 'quitar') return motivo;
  const conRetencion = !esDevolucion(ventana) && ventana.accion !== 'aclarar';
  const condiciones = { conBancos, retenidos: conRetencion ? retenidos : [] };
  return [...pendientesDeLosDatos(ventana.edicion, condiciones), ...motivo];
}
