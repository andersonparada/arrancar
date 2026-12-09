import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosEstablecimiento, Establecimiento } from '../../servicios/establecimientos.api';
import type { Especie } from '../especies';

export const OPCIONES_DE_TENENCIA = { propia: 'Propia', arrendada: 'Arrendada', ajena: 'Ajena' };

/** Lo que muestra cada campo de la ventana mientras se edita un establecimiento. */
export interface EdicionDeEstablecimiento {
  abierta: boolean;
  id: string | null;
  localidadId: string | null;
  /** El nombre de la finca ya guardada: así se ofrece aunque la finca esté inactiva y no venga en la lista. */
  localidadNombre: string;
  cue: string;
  inscritoEnMaga: boolean;
  fechaDeInscripcion: string;
  georreferenciadoAnteSat: boolean;
  tenencia: 'propia' | 'arrendada' | 'ajena';
  titularId: string | null;
  titular: string;
  especies: Especie[];
  observaciones: string;
}

const ESTABLECIMIENTO_NUEVO: Omit<EdicionDeEstablecimiento, 'abierta' | 'id'> = {
  localidadId: null,
  localidadNombre: '',
  cue: '',
  inscritoEnMaga: false,
  fechaDeInscripcion: '',
  georreferenciadoAnteSat: false,
  tenencia: 'propia',
  titularId: null,
  titular: '',
  especies: [],
  observaciones: '',
};

/** La ventana abierta con los datos del establecimiento, o vacía si es nuevo (con las especies habilitadas marcadas). */
export function edicionDe(
  establecimiento?: Establecimiento,
  especiesIniciales: Especie[] = [],
): EdicionDeEstablecimiento {
  if (!establecimiento) return { abierta: true, id: null, ...ESTABLECIMIENTO_NUEVO, especies: [...especiesIniciales] };
  return {
    abierta: true,
    id: establecimiento.id,
    localidadId: establecimiento.localidadId,
    localidadNombre: establecimiento.localidadNombre,
    cue: textoDeEdicion(establecimiento.cue),
    inscritoEnMaga: establecimiento.inscritoEnMaga,
    fechaDeInscripcion: textoDeEdicion(establecimiento.fechaDeInscripcion),
    georreferenciadoAnteSat: establecimiento.georreferenciadoAnteSat,
    tenencia: establecimiento.tenencia,
    titularId: establecimiento.titularId,
    titular: textoDeEdicion(establecimiento.titular),
    especies: [...establecimiento.especies],
    observaciones: textoDeEdicion(establecimiento.observaciones),
  };
}

/**
 * Lo que se manda al servidor: lo vacío como `null`. Con un tercero elegido no se manda el nombre escrito (el servidor
 * toma el del tercero) y sin inscripción en el MAGA no hay fecha de inscripción.
 */
export const datosDeEstablecimiento = (edicion: EdicionDeEstablecimiento): DatosEstablecimiento => ({
  localidadId: edicion.localidadId ?? '',
  cue: textoONulo(edicion.cue),
  inscritoEnMaga: edicion.inscritoEnMaga,
  fechaDeInscripcion: edicion.inscritoEnMaga ? textoONulo(edicion.fechaDeInscripcion) : null,
  georreferenciadoAnteSat: edicion.georreferenciadoAnteSat,
  tenencia: edicion.tenencia,
  titularId: edicion.titularId,
  titular: edicion.titularId ? null : textoONulo(edicion.titular),
  especies: edicion.especies,
  observaciones: textoONulo(edicion.observaciones),
});

/** La tenencia que no es propia pide saber de quién es la finca. */
export const exigeTitular = (tenencia: EdicionDeEstablecimiento['tenencia']): boolean => tenencia !== 'propia';
