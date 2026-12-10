import type { ControlLechero, DatosDeCorreccionDeControl } from '../../servicios/controles-lecheros.api';
import type { DestinoDeControl } from '../../servicios/leche.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { aCentilitros, deCentilitros } from './litros';
import {
  centesimasACentilitros,
  EN_LITROS,
  nombreDeUnidad,
  textoEnUnidad,
  type UnidadDeLeche,
} from './unidad-de-leche';

/** El tope de litros de un control (`numeric(6,2)`). */
const MAXIMO_EN_CENTILITROS = 999999;

/** Lo que se escribe en la ventana del control lechero de una hembra. */
export interface EdicionDeControl {
  abierta: boolean;
  /** El control que se corrige; `null` al registrar uno nuevo. */
  id: string | null;
  fecha: string;
  litros: string;
  destino: DestinoDeControl;
  /** Quien puede vender leche en retiro escribe aquí por qué; vacío si no se va a forzar. */
  motivoDeForzado: string;
  /** El servidor dijo que la hembra está en retiro y que el destino «venta» no se puede sin forzar. */
  pideForzar: boolean;
}

export const controlCerrado = (): EdicionDeControl => ({
  abierta: false,
  id: null,
  fecha: hoyEnIso(),
  litros: '',
  destino: 'venta',
  motivoDeForzado: '',
  pideForzar: false,
});

export const controlNuevo = (hoy: string = hoyEnIso()): EdicionDeControl => ({
  ...controlCerrado(),
  abierta: true,
  fecha: hoy,
});

export const controlParaCorregir = (control: ControlLechero, unidad: UnidadDeLeche = EN_LITROS): EdicionDeControl => ({
  ...controlCerrado(),
  abierta: true,
  id: control.id,
  fecha: control.fecha,
  litros: textoEnUnidad(control.litros, unidad),
  destino: control.destino,
});

/** El forzado solo cuenta si se pidió y el destino es la venta: con otro destino no hay nada que forzar. */
export const estaForzando = (edicion: EdicionDeControl): boolean => edicion.pideForzar && edicion.destino === 'venta';

function litrosValidos(texto: string, unidad: UnidadDeLeche): boolean {
  const escrito = aCentilitros(texto);
  return escrito !== null && escrito > 0 && centesimasACentilitros(escrito, unidad) <= MAXIMO_EN_CENTILITROS;
}

/** Los errores por campo que se pueden detectar sin preguntar al servidor. */
export function erroresDeControl(edicion: EdicionDeControl, unidad: UnidadDeLeche = EN_LITROS): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!litrosValidos(edicion.litros, unidad))
    errores.litros = `Escriba las ${nombreDeUnidad(unidad)} de la hembra como un número mayor que cero, hasta el equivalente de 9,999.99 litros.`;
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha del control.';
  const motivo = edicion.motivoDeForzado.trim();
  if (estaForzando(edicion) && (motivo.length < 10 || motivo.length > 300))
    errores.motivo = 'Explique por qué se vende leche en retiro: de 10 a 300 letras.';
  return errores;
}

/** Los datos del control; `null` si aún falta algo. El forzado solo viaja si el servidor lo pidió y se explicó. */
export function datosDeControl(
  edicion: EdicionDeControl,
  unidad: UnidadDeLeche = EN_LITROS,
): DatosDeCorreccionDeControl | null {
  if (Object.keys(erroresDeControl(edicion, unidad)).length) return null;
  const motivo = edicion.motivoDeForzado.trim();
  return {
    fecha: edicion.fecha,
    litros: deCentilitros(centesimasACentilitros(aCentilitros(edicion.litros) ?? 0, unidad)),
    destino: edicion.destino,
    forzarRetiro: estaForzando(edicion) && motivo ? { motivo } : null,
  };
}
