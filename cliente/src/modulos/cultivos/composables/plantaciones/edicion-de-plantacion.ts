import { numeroONulo, textoDeEdicion, textoONulo, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { Cultivo } from '../../servicios/cultivos.api';
import type {
  DatosDeEdicionDePlantacion,
  DatosDePlantacion,
  EstadoDePlantacion,
  Plantacion,
} from '../../servicios/plantaciones.api';
import {
  renglonesDePlantacion,
  renglonNuevo,
  superficiesDeRenglones,
  type RenglonDeParcela,
} from '../siembra/edicion-de-parcelas';
import type { AjustesDeSuperficie } from '../superficie/unidades-de-superficie';

export const OPCIONES_DE_ESTADO_DE_PLANTACION: Record<EstadoDePlantacion, string> = {
  en_formacion: 'En formación',
  en_produccion: 'En producción',
  retirada: 'Retirada',
  perdida: 'Perdida total',
};

/** Lo que muestra cada campo del formulario mientras se registra o se edita una plantación. */
export interface EdicionDePlantacion {
  id: string | null;
  codigo: string;
  localidadId: string | null;
  cultivoId: string | null;
  variedadId: string | null;
  fechaDeSiembra: string;
  plantas: string | number;
  distanciamiento: string;
  nombreDelCicloDeFormacion: string;
  observaciones: string;
  parcelas: RenglonDeParcela[];
}

/** Una plantación nueva: una parcela por llenar y la localidad que ya traiga la dirección. */
export function edicionNuevaDePlantacion(
  ajustes: AjustesDeSuperficie,
  localidadId: string | null,
): EdicionDePlantacion {
  return {
    id: null,
    codigo: '',
    localidadId,
    cultivoId: null,
    variedadId: null,
    fechaDeSiembra: '',
    plantas: '',
    distanciamiento: '',
    nombreDelCicloDeFormacion: '',
    observaciones: '',
    parcelas: [renglonNuevo(ajustes)],
  };
}

/** El formulario con lo que ya tiene la plantación guardada. */
export function edicionDePlantacion(plantacion: Plantacion, ajustes: AjustesDeSuperficie): EdicionDePlantacion {
  return {
    id: plantacion.id,
    codigo: plantacion.codigo,
    localidadId: plantacion.localidadId,
    cultivoId: plantacion.cultivoId,
    variedadId: plantacion.variedadId,
    fechaDeSiembra: plantacion.fechaDeSiembra,
    plantas: textoDeEdicion(plantacion.plantas),
    distanciamiento: textoDeEdicion(plantacion.distanciamiento),
    nombreDelCicloDeFormacion: '',
    observaciones: textoDeEdicion(plantacion.observaciones),
    parcelas: renglonesDePlantacion(plantacion.parcelas, ajustes),
  };
}

/** Lo que se puede cambiar de una plantación ya registrada. */
export const cambioDePlantacion = (edicion: EdicionDePlantacion): DatosDeEdicionDePlantacion => ({
  variedadId: edicion.variedadId,
  plantas: numeroONulo(edicion.plantas),
  distanciamiento: textoONulo(edicion.distanciamiento),
  observaciones: textoONulo(edicion.observaciones),
});

/** Lo que se manda para registrar la plantación. */
export const datosDePlantacion = (edicion: EdicionDePlantacion): DatosDePlantacion => ({
  ...cambioDePlantacion(edicion),
  codigo: edicion.codigo.trim().toUpperCase(),
  localidadId: edicion.localidadId ?? '',
  cultivoId: edicion.cultivoId ?? '',
  fechaDeSiembra: edicion.fechaDeSiembra,
  nombreDelCicloDeFormacion: textoONulo(edicion.nombreDelCicloDeFormacion),
  parcelas: superficiesDeRenglones(edicion.parcelas),
});

/**
 * Los cultivos que se siembran como plantación: los que duran (permanentes y semipermanentes) y no van como ciclo
 * productivo (`diseno-cultivos.md` §22.2). Es solo para no ofrecer lo que no sirve; el servidor lo valida igual.
 */
export const cultivosParaPlantacion = (cultivos: Cultivo[]): Cultivo[] =>
  cultivos.filter(
    (cultivo) => cultivo.activo && cultivo.clase !== 'anual' && cultivo.tratamientoDeSiembra !== 'ciclo_productivo',
  );

/** Los cultivos por nombre, para un selector. */
export const opcionesDeCultivos = (cultivos: Cultivo[]): OpcionDeRegistro[] => [
  { valor: null, texto: 'Elija un cultivo' },
  ...[...cultivos]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map(({ id, nombre }) => ({ valor: id, texto: nombre })),
];
