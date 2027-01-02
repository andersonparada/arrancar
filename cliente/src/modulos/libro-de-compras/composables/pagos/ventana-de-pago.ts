import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ImpuestoRetenido, PagoDeCompra, PagosDeUnDocumento } from '../../servicios/pagos.api';
import { FORMAS, nombreDeLaAccion } from '../../textos-de-compras-pagadas';
import type { DatosDeLaFactura } from './datos-de-la-factura';
import type { GuardadoDelPago } from './dinero-guardado-del-pago';
import { edicionDePagoVacia, pendientesDeLosDatos, type EdicionDePago } from './edicion-de-pago';

export type AccionDePago = 'yaSePago' | 'aclarar' | 'devolvio' | 'corregir' | 'quitar';

export interface VentanaDePago {
  abierta: boolean;
  accion: AccionDePago;
  /** El pago que se aclara, corrige o quita. */
  pago: PagoDeCompra | null;
  edicion: EdicionDePago;
  motivo: string;
  /** «¿Ya anuló la salida que anotó a mano?», al corregir un pago viejo. */
  salidaAManoAnulada: 'si' | 'no' | null;
}

export const ventanaCerrada = (): VentanaDePago => ({
  abierta: false,
  accion: 'yaSePago',
  pago: null,
  edicion: edicionDePagoVacia(),
  motivo: '',
  salidaAManoAnulada: null,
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
  return { abierta: true, accion, pago, edicion, motivo: '', salidaAManoAnulada: null };
}

export const esDevolucion = ({ accion, pago }: VentanaDePago): boolean =>
  accion === 'devolvio' || (accion !== 'yaSePago' && pago?.sentido === 'devolucion');

/** El día que decide lo del dinero guardado: al aclarar no se escribe otro, así que es el del pago que ya está. */
export const fechaDeLaConsulta = ({ accion, pago, edicion }: VentanaDePago): string =>
  accion === 'aclarar' && pago ? pago.fecha.slice(0, 10) : edicion.fecha;

export const pideMotivo = ({ accion, edicion }: VentanaDePago): boolean =>
  accion === 'corregir' || accion === 'quitar' || (accion === 'aclarar' && edicion.forma === 'contador');

export const tituloDeLaVentana = (ventana: VentanaDePago): string =>
  nombreDeLaAccion(ventana.accion, esDevolucion(ventana) ? 'devolucion' : 'pago');

const EXITOS: Record<AccionDePago, string> = {
  yaSePago: 'Pago anotado.',
  devolvio: 'Devolución anotada.',
  aclarar: 'Quedó aclarado con qué se pagó.',
  corregir: 'Pago corregido.',
  quitar: 'Pago quitado.',
};
const EXITOS_DE_LA_DEVOLUCION = { corregir: 'Devolución corregida.', quitar: 'Devolución quitada.' } as const;

/** Lo que se dice al terminar, según fuera un pago o una devolución. */
export function exitoDeLaVentana(ventana: VentanaDePago): string {
  const { accion } = ventana;
  const deDevolucion = esDevolucion(ventana) && (accion === 'corregir' || accion === 'quitar');
  return deDevolucion ? EXITOS_DE_LA_DEVOLUCION[accion] : EXITOS[accion];
}

function alQuitarDeLaFactura(pago: PagoDeCompra): string {
  const queda =
    pago.sentido === 'pago' ? 'La factura vuelve a deber ese dinero.' : 'El proveedor vuelve a deber ese dinero.';
  return `Se quita ${describir(pago)}. ${queda}${alQuitar(pago)}`;
}

const describir = (pago: PagoDeCompra): string =>
  `${formatearMonto(pago.monto)} del ${formatearFecha(pago.fecha)} (${FORMAS[pago.forma].toLowerCase()})`;

/** Un pago cuya salida se anotó a mano: corregirlo sin anularla bajaría dos veces el mismo dinero. */
export const pideLaSalidaAMano = ({ accion, pago }: VentanaDePago, conVentas: boolean): boolean =>
  conVentas &&
  accion === 'corregir' &&
  !!pago &&
  pago.sentido === 'pago' &&
  pago.conDineroGuardado &&
  !pago.conMovimientoGuardado;

/** Lo que quitar el pago hace con el dinero guardado, si fue el sistema quien lo movió. */
function alQuitar(pago: PagoDeCompra): string {
  if (!pago.conMovimientoGuardado) return '';
  const monto = formatearMonto(pago.monto);
  return pago.sentido === 'pago'
    ? ` ${monto} vuelven al dinero guardado.`
    : ` ${monto} vuelven a salir del dinero guardado.`;
}

/** Lo que va a pasar, dicho antes de confirmar. */
export function resumenDeLaVentana(ventana: VentanaDePago, actual: PagosDeUnDocumento): string {
  const { accion, pago } = ventana;
  if (accion === 'yaSePago') return `Falta por pagar ${formatearMonto(actual.saldo)}.`;
  if (accion === 'devolvio') return `El proveedor le debe ${formatearMonto(-Number(actual.saldo))}.`;
  if (!pago) return '';
  if (accion === 'quitar') return alQuitarDeLaFactura(pago);
  if (accion === 'aclarar') return `Se aclara con qué se pagaron ${describir(pago)}. El día no cambia.`;
  return `Se cambia ${describir(pago)}. Queda el historial con su motivo.`;
}

/** Lo que cambia las preguntas de la ventana según la empresa. */
export interface CondicionesDeLaVentana {
  conBancos: boolean;
  retenidos?: ImpuestoRetenido[];
  conVentas?: boolean;
  guardado?: GuardadoDelPago | undefined;
}

/** Lo que falta de las preguntas del pago, que cambian según sea pago, devolución o aclaración. */
function delPago(ventana: VentanaDePago, { conBancos, retenidos = [], guardado }: CondicionesDeLaVentana): string[] {
  const devolucion = esDevolucion(ventana);
  const conRetencion = !devolucion && ventana.accion !== 'aclarar';
  return pendientesDeLosDatos(ventana.edicion, {
    conBancos,
    retenidos: conRetencion ? retenidos : [],
    guardado: devolucion ? undefined : guardado,
  });
}

/** Lo que falta para poder confirmar. */
export function pendientesDeLaVentana(ventana: VentanaDePago, empresa: CondicionesDeLaVentana): string[] {
  const motivo = pideMotivo(ventana) && !ventana.motivo.trim() ? ['escribir el motivo'] : [];
  if (ventana.accion === 'quitar') return motivo;
  const aMano = pideLaSalidaAMano(ventana, !!empresa.conVentas) && !ventana.salidaAManoAnulada;
  const salida = aMano ? ['decir si ya anuló la salida que anotó a mano'] : [];
  return [...delPago(ventana, empresa), ...salida, ...motivo];
}
