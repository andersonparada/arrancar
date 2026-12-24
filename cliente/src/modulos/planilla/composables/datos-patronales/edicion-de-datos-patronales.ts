import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  ActividadDeSalarioMinimo,
  DatosPatronales,
  EstadoDeInscripcion,
} from '../../servicios/datos-patronales.api';

export const OPCIONES_DE_ESTADO: Record<EstadoDeInscripcion, string> = {
  inscrita: 'Inscrita en el IGSS',
  en_tramite: 'Inscripción en trámite',
  no_inscrita: 'No inscrita en el IGSS',
};

export const OPCIONES_DE_ACTIVIDAD: Record<ActividadDeSalarioMinimo, string> = {
  agricola: 'Agrícola',
  no_agricola: 'No agrícola',
  exportadora_maquila: 'Exportadora y maquila',
};

/** Lo que muestra cada campo del formulario de los datos patronales. */
export interface EdicionDeDatosPatronales {
  estadoDeInscripcion: EstadoDeInscripcion;
  fechaDeTramite: string;
  numeroPatronal: string;
  fechaDeInscripcion: string;
  aplicaIrtra: boolean;
  motivoSinIrtra: string;
  aplicaIntecap: boolean;
  motivoSinIntecap: string;
  actividadPredeterminada: ActividadDeSalarioMinimo;
  libroDeSalariosAutorizacion: string;
}

/** El formulario con lo guardado; una empresa que aún no registra nada parte de lo que el servidor propone. */
export function edicionDe(datos: DatosPatronales): EdicionDeDatosPatronales {
  return {
    estadoDeInscripcion: datos.estadoDeInscripcion,
    fechaDeTramite: textoDeEdicion(datos.fechaDeTramite),
    numeroPatronal: textoDeEdicion(datos.numeroPatronal),
    fechaDeInscripcion: textoDeEdicion(datos.fechaDeInscripcion),
    aplicaIrtra: datos.aplicaIrtra,
    motivoSinIrtra: textoDeEdicion(datos.motivoSinIrtra),
    aplicaIntecap: datos.aplicaIntecap,
    motivoSinIntecap: textoDeEdicion(datos.motivoSinIntecap),
    actividadPredeterminada: datos.actividadPredeterminada,
    libroDeSalariosAutorizacion: textoDeEdicion(datos.libroDeSalariosAutorizacion),
  };
}

export const edicionVacia = (): EdicionDeDatosPatronales =>
  edicionDe({
    estadoDeInscripcion: 'no_inscrita',
    fechaDeTramite: null,
    numeroPatronal: null,
    fechaDeInscripcion: null,
    aplicaIrtra: true,
    motivoSinIrtra: null,
    aplicaIntecap: true,
    motivoSinIntecap: null,
    actividadPredeterminada: 'no_agricola',
    libroDeSalariosAutorizacion: null,
  });

/** Qué datos de la inscripción se piden según el estado. */
export function camposDeInscripcion(estado: EstadoDeInscripcion) {
  return {
    fechaDeTramite: estado === 'en_tramite',
    numeroPatronal: estado !== 'no_inscrita',
    fechaDeInscripcion: estado === 'inscrita',
  };
}

const siAplica = (aplica: boolean, texto: string): string | null => (aplica ? textoONulo(texto) : null);

/** Lo que se manda: lo que no corresponde al estado de la inscripción o a una cuota que sí se paga va vacío. */
export function datosPatronales(edicion: EdicionDeDatosPatronales): DatosPatronales {
  const aplica = camposDeInscripcion(edicion.estadoDeInscripcion);
  return {
    estadoDeInscripcion: edicion.estadoDeInscripcion,
    fechaDeTramite: siAplica(aplica.fechaDeTramite, edicion.fechaDeTramite),
    numeroPatronal: siAplica(aplica.numeroPatronal, edicion.numeroPatronal),
    fechaDeInscripcion: siAplica(aplica.fechaDeInscripcion, edicion.fechaDeInscripcion),
    aplicaIrtra: edicion.aplicaIrtra,
    motivoSinIrtra: siAplica(!edicion.aplicaIrtra, edicion.motivoSinIrtra),
    aplicaIntecap: edicion.aplicaIntecap,
    motivoSinIntecap: siAplica(!edicion.aplicaIntecap, edicion.motivoSinIntecap),
    actividadPredeterminada: edicion.actividadPredeterminada,
    libroDeSalariosAutorizacion: textoONulo(edicion.libroDeSalariosAutorizacion),
  };
}

/**
 * Lo que hay que aclarar antes de guardar cuando el cambio tiene consecuencias en la planilla, o `null` si no hace falta:
 * dejar la empresa como no inscrita quita el IGSS laboral de los recibos.
 */
export function confirmacionDeLaInscripcion(
  anterior: EstadoDeInscripcion | null,
  nuevo: EstadoDeInscripcion,
): string | null {
  if (nuevo !== 'no_inscrita' || anterior === null || anterior === 'no_inscrita') return null;
  return (
    'Mientras la empresa no esté inscrita, la planilla no calcula ni retiene el IGSS laboral: ' +
    'las planillas calculadas que aún no se aprueben tendrán que recalcularse. ¿Guardar este cambio?'
  );
}
