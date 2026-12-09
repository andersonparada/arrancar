import { formatearCantidad, formatearOpcion, formatearTexto } from '@/modulos/core/utilidades/formato';
import { OPCIONES_DE_CLASE, OPCIONES_DE_TRATAMIENTO_DE_SIEMBRA } from './edicion-de-cultivo';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { Cultivo } from '../../servicios/cultivos.api';

/** Lo que muestra la tarjeta del cultivo además de nombre, ya con formato. */
export const detallesDeCultivo = (registro: Cultivo): DetalleDeRegistro[] => [
  { etiqueta: 'Clase', valor: formatearOpcion(OPCIONES_DE_CLASE, registro.clase) },
  { etiqueta: 'Nombre científico', valor: formatearTexto(registro.nombreCientifico) },
  {
    etiqueta: 'Tratamiento de la siembra',
    valor: formatearOpcion(OPCIONES_DE_TRATAMIENTO_DE_SIEMBRA, registro.tratamientoDeSiembra),
  },
  { etiqueta: 'Días de ciclo', valor: formatearTexto(registro.diasDeCiclo) },
  { etiqueta: 'Meses de formación', valor: formatearTexto(registro.mesesDeFormacion) },
  { etiqueta: 'Días a la primera cosecha', valor: formatearTexto(registro.diasAPrimeraCosecha) },
  { etiqueta: 'Vida productiva (meses)', valor: formatearTexto(registro.vidaProductivaMeses) },
  { etiqueta: 'Unidad del rendimiento', valor: formatearTexto(registro.unidadDeRendimiento) },
  { etiqueta: 'Rendimiento esperado por manzana', valor: formatearCantidad(registro.rendimientoEsperado) },
];

/** Lo que muestra la tarjeta en la lista: lo esencial; el resto está en la ficha. */
export const resumenDeCultivo = (registro: Cultivo): DetalleDeRegistro[] => detallesDeCultivo(registro).slice(0, 3);
