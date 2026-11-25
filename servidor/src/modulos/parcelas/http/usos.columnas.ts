import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';

const USOS = {
  pastoreo: 'Pastoreo',
  cultivo_anual: 'Cultivo anual',
  cultivo_permanente: 'Cultivo permanente',
  plantacion_forestal: 'Plantación forestal',
  bosque: 'Bosque',
  conservacion: 'Conservación',
  infraestructura: 'Infraestructura',
  cedida_a_terceros: 'Cedida a terceros',
  sin_uso: 'Sin uso',
  otro: 'Otro (escriba el detalle)',
};

/**
 * Las columnas del Excel de usos históricos: la parcela por su código y el período. Sin «Hasta» el uso queda vigente y
 * cierra el anterior la víspera; con «Hasta» es un período del pasado y no toca los demás.
 */
export const columnasDeUsos: Columna[] = [
  { clave: 'parcelaCodigo', titulo: 'Código de la parcela', requerido: true, tipo: 'texto' },
  { clave: 'uso', titulo: 'Uso', requerido: true, tipo: 'lista', opciones: USOS },
  { clave: 'detalle', titulo: 'Detalle', requerido: false, tipo: 'texto' },
  { clave: 'desde', titulo: 'Desde', requerido: true, tipo: 'fecha' },
  { clave: 'hasta', titulo: 'Hasta', requerido: false, tipo: 'fecha' },
  { clave: 'licenciaInab', titulo: 'Licencia del INAB', requerido: false, tipo: 'texto' },
  { clave: 'observaciones', titulo: 'Observaciones', requerido: false, tipo: 'texto' },
];
