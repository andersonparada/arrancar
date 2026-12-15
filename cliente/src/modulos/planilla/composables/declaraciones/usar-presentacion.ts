import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import { usarAccionConVentana } from '../planillas/usar-accion-con-ventana';
import type { Declaracion } from '../../servicios/declaraciones.tipos';
import { apiDeclaraciones } from '../../servicios/declaraciones.api';
import {
  datosDePresentacion,
  presentacionCerrada,
  problemasDePresentacion,
  type EdicionDePresentacion,
} from './edicion-de-declaracion';
import { resumenDePresentar } from './resumenes-de-declaracion';

/** Marcar la declaración como presentada en el IGSS: número de su planilla, fecha, y la pregunta de confirmar. */
export function usarPresentacion(declaracion: () => Declaracion | null, alTerminar: () => Promise<void>) {
  const accion = usarAccionConVentana<EdicionDePresentacion, Declaracion>({
    cerrada: presentacionCerrada,
    validar: (edicion) => problemasDePresentacion(edicion, fechaDeHoy()),
    confirmar: (edicion) =>
      usarAvisos().confirmar({
        titulo: 'Confirmar la presentación',
        mensaje: resumenDePresentar({ mes: declaracion()!.mes, numero: edicion.numeroDePlanillaIgss.trim() }),
        textoConfirmar: 'Marcar como presentada',
      }),
    enviar: (edicion) => apiDeclaraciones.presentar(declaracion()!.id, datosDePresentacion(edicion)),
    exito: () => 'Declaración presentada. Falta pagar la boleta del IGSS.',
    alTerminar,
  });
  const abrir = (): void => accion.abrir({ ...presentacionCerrada(), abierta: true, fecha: fechaDeHoy() });
  return { ...accion, abrir };
}
