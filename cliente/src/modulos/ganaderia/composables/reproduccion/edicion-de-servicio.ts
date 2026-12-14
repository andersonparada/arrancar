import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeServicio, TipoDeServicio } from '../../servicios/reproduccion.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { conErrores, errorDeFecha, type ResultadoDeEdicion } from './resultado-de-edicion';

/** La hembra sobre la que se registra algo: su id y cómo se la nombra en la ventana. */
export interface HembraElegida {
  id: string;
  rotulo: string;
}

/** Lo que se escribe al registrar un servicio. */
export interface EdicionDeServicio {
  abierta: boolean;
  hembra: HembraElegida | null;
  fecha: string;
  tipo: TipoDeServicio;
  /** El toro propio, elegido del hato. */
  toroId: string | null;
  /** El toro ajeno o la pajilla, escrito. */
  toroExterno: string;
  responsable: string;
}

export const servicioCerrado = (): EdicionDeServicio => ({
  abierta: false,
  hembra: null,
  fecha: hoyEnIso(),
  tipo: 'monta_natural',
  toroId: null,
  toroExterno: '',
  responsable: '',
});

/** Un servicio nuevo: de hoy, monta natural y con quien lo registra como responsable. */
export const servicioNuevo = (
  hembra: HembraElegida,
  responsable: string,
  hoy: string = hoyEnIso(),
): EdicionDeServicio => ({ ...servicioCerrado(), abierta: true, hembra, fecha: hoy, responsable });

function erroresDelServicio(edicion: EdicionDeServicio, hoy: string): Record<string, string> {
  const errores: Record<string, string> = {};
  const fecha = errorDeFecha(edicion.fecha, hoy);
  if (fecha) errores.fecha = fecha;
  if (edicion.toroId && textoONulo(edicion.toroExterno)) {
    errores.toroExterno = 'Elija el toro de la lista o escriba el toro ajeno, no los dos.';
  }
  if (!edicion.hembra) errores.hembraId = 'Elija la hembra.';
  return errores;
}

/** Lo que se manda, o los errores a mostrar: el toro propio y el ajeno no van juntos (la monta en potrero va sin toro). */
export function datosDeServicio(
  edicion: EdicionDeServicio,
  contexto: { clave: string; jornadaId?: string | null; hoy?: string },
): ResultadoDeEdicion<DatosDeServicio> {
  const errores = erroresDelServicio(edicion, contexto.hoy ?? hoyEnIso());
  if (Object.keys(errores).length || !edicion.hembra) return conErrores(errores);
  return {
    datos: {
      hembraId: edicion.hembra.id,
      fecha: edicion.fecha,
      tipo: edicion.tipo,
      toroId: edicion.toroId,
      toroExterno: textoONulo(edicion.toroExterno),
      responsable: textoONulo(edicion.responsable),
      jornadaId: contexto.jornadaId ?? null,
      claveDeCaptura: contexto.clave,
    },
  };
}
