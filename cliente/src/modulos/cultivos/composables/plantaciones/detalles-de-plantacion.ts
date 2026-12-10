import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearOpcion, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Plantacion } from '../../servicios/plantaciones.api';
import { centesimasATexto, textoACentesimas } from '../superficie/edicion-de-superficie';
import { OPCIONES_DE_ESTADO_DE_PLANTACION } from './edicion-de-plantacion';

/** Cómo se muestran los m² del servidor (en la unidad de la empresa). */
type MostrarSuperficie = (metrosCuadrados: string | null) => string;

/** Los m² de todas las parcelas de la plantación, sumados en centésimas enteras. */
export const superficieTotalDeLaPlantacion = (plantacion: Pick<Plantacion, 'parcelas'>): string =>
  centesimasATexto(plantacion.parcelas.reduce((suma, { superficieM2 }) => suma + textoACentesimas(superficieM2), 0));

/** Lo que muestra la tarjeta de la plantación en la lista: lo esencial; el resto está en la ficha. */
export const resumenDePlantacion = (plantacion: Plantacion, mostrar: MostrarSuperficie): DetalleDeRegistro[] => [
  {
    etiqueta: 'Cultivo',
    valor: plantacion.variedadNombre
      ? `${plantacion.cultivoNombre} · ${plantacion.variedadNombre}`
      : plantacion.cultivoNombre,
  },
  { etiqueta: 'Localidad', valor: plantacion.localidadNombre },
  { etiqueta: 'Siembra', valor: formatearFecha(plantacion.fechaDeSiembra) },
  { etiqueta: 'Superficie', valor: mostrar(superficieTotalDeLaPlantacion(plantacion)) },
];

/** Todos los datos de la ficha de la plantación, ya con formato. */
export const detallesDePlantacion = (plantacion: Plantacion, mostrar: MostrarSuperficie): DetalleDeRegistro[] => [
  { etiqueta: 'Estado', valor: formatearOpcion(OPCIONES_DE_ESTADO_DE_PLANTACION, plantacion.estado) },
  { etiqueta: 'Cultivo', valor: plantacion.cultivoNombre },
  { etiqueta: 'Variedad', valor: formatearTexto(plantacion.variedadNombre) },
  { etiqueta: 'Localidad', valor: plantacion.localidadNombre },
  { etiqueta: 'Fecha de siembra', valor: formatearFecha(plantacion.fechaDeSiembra) },
  {
    etiqueta: 'Inicio de producción',
    valor: plantacion.fechaDeInicioDeProduccion
      ? formatearFecha(plantacion.fechaDeInicioDeProduccion)
      : formatearTexto(null),
  },
  { etiqueta: 'Plantas', valor: formatearTexto(plantacion.plantas) },
  { etiqueta: 'Distanciamiento', valor: formatearTexto(plantacion.distanciamiento) },
  { etiqueta: 'Superficie', valor: mostrar(superficieTotalDeLaPlantacion(plantacion)) },
  { etiqueta: 'Observaciones', valor: formatearTexto(plantacion.observaciones) },
];

/** Las parcelas de la plantación para la ficha. */
export const parcelasDeLaPlantacion = (plantacion: Plantacion, mostrar: MostrarSuperficie) =>
  plantacion.parcelas.map((parcela) => ({
    clave: parcela.parcelaId,
    codigo: parcela.parcelaCodigo,
    nombre: parcela.parcelaNombre,
    area: mostrar(parcela.superficieM2),
  }));
