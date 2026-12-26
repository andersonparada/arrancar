import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { usarAccionConVentana } from '../planillas/usar-accion-con-ventana';
import { anulacionDePagoCerrada, datosDeAnulacionDePago, problemasDeAnulacionDePago } from './anulacion-de-pago';
import type { DatosDeAnulacionDePago } from '../../servicios/pagos.tipos';

/** Anular un pago o un retiro: pide el motivo (y, si hace falta, otra fecha contable) y refresca la pantalla. */
export function usarAnulacionDePago<R>(opciones: {
  enviar: (datos: DatosDeAnulacionDePago) => Promise<R>;
  exito: string;
  alTerminar: (resultado: R) => Promise<void>;
}) {
  const accion = usarAccionConVentana({
    cerrada: anulacionDePagoCerrada,
    validar: (edicion) => problemasDeAnulacionDePago(edicion, fechaDeHoy()),
    enviar: (edicion) => opciones.enviar(datosDeAnulacionDePago(edicion)),
    exito: () => opciones.exito,
    alTerminar: opciones.alTerminar,
  });
  return { ...accion, abrir: () => accion.abrir({ ...anulacionDePagoCerrada(), abierta: true }) };
}
