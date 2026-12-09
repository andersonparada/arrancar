import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  DatosDeCambioDeIdentificacion,
  DatosDeReclasificacion,
  FichaDeAnimal,
  MotivoDeCategoria,
  MotivoDeIdentificacion,
  Proposito,
} from '../../servicios/animales.api';
import { hoyEnIso } from './edicion-de-animal';

/** La ventana de reclasificar: la categoría y el propósito nuevos y desde cuándo rigen. */
export interface EdicionDeReclasificacion {
  abierta: boolean;
  categoria: string | null;
  proposito: Proposito;
  fecha: string;
  motivo: Exclude<MotivoDeCategoria, 'alta'>;
}

/** La ventana de cambiar el arete o el DIIO. */
export interface EdicionDeIdentificacion {
  abierta: boolean;
  campo: 'arete' | 'diio';
  nuevo: string;
  motivo: MotivoDeIdentificacion;
  fecha: string;
}

export const reclasificacionCerrada = (): EdicionDeReclasificacion => ({
  abierta: false,
  categoria: null,
  proposito: 'cria',
  fecha: hoyEnIso(),
  motivo: 'manual',
});

export const identificacionCerrada = (): EdicionDeIdentificacion => ({
  abierta: false,
  campo: 'arete',
  nuevo: '',
  motivo: 'perdida',
  fecha: hoyEnIso(),
});

/** Reclasificar parte del propósito y la categoría que ya tiene; la categoría nueva la elige el operador. */
export const reclasificacionDe = (ficha: FichaDeAnimal): EdicionDeReclasificacion => ({
  ...reclasificacionCerrada(),
  abierta: true,
  proposito: ficha.proposito,
});

/** Cambiar la identificación parte de lo escrito hoy, para corregirlo en vez de empezar de cero. */
export const identificacionDe = (ficha: FichaDeAnimal, campo: 'arete' | 'diio'): EdicionDeIdentificacion => ({
  ...identificacionCerrada(),
  abierta: true,
  campo,
  nuevo: textoDeEdicion(ficha[campo]),
});

export const datosDeReclasificacion = (edicion: EdicionDeReclasificacion): DatosDeReclasificacion => ({
  categoria: edicion.categoria ?? '',
  proposito: edicion.proposito,
  fecha: edicion.fecha,
  motivo: edicion.motivo,
});

export const datosDeIdentificacion = (edicion: EdicionDeIdentificacion): DatosDeCambioDeIdentificacion => ({
  campo: edicion.campo,
  nuevo: textoONulo(edicion.nuevo),
  motivo: edicion.motivo,
  fecha: edicion.fecha,
});

/** El nombre del campo que se cambia, para los títulos de la ventana. */
export const nombreDelCampo = (campo: 'arete' | 'diio'): string => (campo === 'arete' ? 'arete' : 'DIIO');
