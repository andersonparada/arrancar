import { numeroONulo, textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosCultivo, Cultivo } from '../../servicios/cultivos.api';

export const OPCIONES_DE_CLASE = { anual: 'Anual', permanente: 'Permanente', semipermanente: 'Semipermanente' };

export const OPCIONES_DE_TRATAMIENTO_DE_SIEMBRA = { plantacion: 'Plantación', ciclo_productivo: 'Ciclo productivo' };

/** Qué significa cada tratamiento de la siembra y qué hace el sistema con él (`diseno-cultivos.md` §22.2). */
export const AYUDA_DE_TRATAMIENTO = {
  plantacion:
    'La plantación pasa por una etapa de formación, su costo se acumula como activo fijo y después se reparte entre sus campañas (el café, el aguacate).',
  ciclo_productivo:
    'Un solo ciclo desde la siembra hasta la renovación, sin activo fijo: el costo se reparte sobre toda la producción de su vida (la papaya, la piña, el plátano).',
  sinElegir: 'Si no elige, se usa Plantación. Es una decisión de cada empresa y puede cambiarla.',
} as const;

/** La ayuda del tratamiento elegido. */
export const ayudaDeTratamiento = (tratamiento: EdicionDeCultivo['tratamientoDeSiembra']): string =>
  AYUDA_DE_TRATAMIENTO[tratamiento ?? 'sinElegir'];

/** Lo que muestra cada campo de la ventana mientras se edita un cultivo. */
export interface EdicionDeCultivo {
  abierta: boolean;
  id: string | null;
  nombre: string;
  clase: 'anual' | 'permanente' | 'semipermanente';
  nombreCientifico: string;
  tratamientoDeSiembra: 'plantacion' | 'ciclo_productivo' | null;
  diasDeCiclo: string | number;
  mesesDeFormacion: string | number;
  diasAPrimeraCosecha: string | number;
  vidaProductivaMeses: string | number;
  unidadDeRendimiento: string;
  rendimientoEsperado: string | number;
  activo: boolean;
}

const CULTIVO_NUEVO: Omit<EdicionDeCultivo, 'abierta' | 'id'> = {
  nombre: '',
  clase: 'anual',
  nombreCientifico: '',
  tratamientoDeSiembra: null,
  diasDeCiclo: '',
  mesesDeFormacion: '',
  diasAPrimeraCosecha: '',
  vidaProductivaMeses: '',
  unidadDeRendimiento: '',
  rendimientoEsperado: '',
  activo: true,
};

/** La ventana abierta con los datos del cultivo, o vacía si es nuevo. */
export function edicionDe(cultivo?: Cultivo): EdicionDeCultivo {
  if (!cultivo) return { abierta: true, id: null, ...CULTIVO_NUEVO };
  return {
    abierta: true,
    id: cultivo.id,
    nombre: textoDeEdicion(cultivo.nombre),
    clase: cultivo.clase,
    nombreCientifico: textoDeEdicion(cultivo.nombreCientifico),
    tratamientoDeSiembra: cultivo.tratamientoDeSiembra,
    diasDeCiclo: textoDeEdicion(cultivo.diasDeCiclo),
    mesesDeFormacion: textoDeEdicion(cultivo.mesesDeFormacion),
    diasAPrimeraCosecha: textoDeEdicion(cultivo.diasAPrimeraCosecha),
    vidaProductivaMeses: textoDeEdicion(cultivo.vidaProductivaMeses),
    unidadDeRendimiento: textoDeEdicion(cultivo.unidadDeRendimiento),
    rendimientoEsperado: textoDeEdicion(cultivo.rendimientoEsperado),
    activo: cultivo.activo,
  };
}

/** Solo las plantas que duran (permanentes y semipermanentes) llevan tratamiento y tiempos de formación y vida. */
export const llevaTiemposDePlanta = (edicion: Pick<EdicionDeCultivo, 'clase'>): boolean => edicion.clase !== 'anual';

/** Lo que se manda al servidor: lo vacío como `null` y los números como números; un anual no manda lo de las plantas que duran. */
export const datosDeCultivo = (edicion: EdicionDeCultivo): DatosCultivo => {
  const planta = llevaTiemposDePlanta(edicion);
  return {
    nombre: edicion.nombre,
    clase: edicion.clase,
    nombreCientifico: textoONulo(edicion.nombreCientifico),
    tratamientoDeSiembra: planta ? edicion.tratamientoDeSiembra : null,
    diasDeCiclo: numeroONulo(edicion.diasDeCiclo),
    mesesDeFormacion: planta ? numeroONulo(edicion.mesesDeFormacion) : null,
    diasAPrimeraCosecha: planta ? numeroONulo(edicion.diasAPrimeraCosecha) : null,
    vidaProductivaMeses: planta ? numeroONulo(edicion.vidaProductivaMeses) : null,
    unidadDeRendimiento: textoONulo(edicion.unidadDeRendimiento),
    rendimientoEsperado: textoONulo(edicion.rendimientoEsperado),
    activo: edicion.activo,
  };
};
