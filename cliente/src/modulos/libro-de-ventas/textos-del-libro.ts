import type { TipoDeLibro } from './servicios/libro.api';

export const VENTANA_DEL_LIBRO = {
  titulo: 'Libro de ventas',
  descripcion: 'Las ventas del mes, listas para revisar y llevar al contador.',
  exportar: 'Exportar a Excel',
  borrador: 'Ver borrador (PDF)',
  borradorAyuda: 'El borrador no lleva número de folio y no gasta hojas.',
  borradorAuxiliar: 'Bajar PDF auxiliar',
  borradorAuxiliarAyuda: 'Este régimen no emite con folios: el PDF auxiliar es el que se lleva al contador.',
  emitir: 'Emitir con folios',
  corregirFolio: 'Corregir el último folio',
  isrMensual: 'Datos para el ISR mensual',
  sinVentas: 'No hay ventas en este período',
  sinVentasAyuda: 'Registre las facturas del mes en Documentos de venta, o escoja otro período.',
} as const;

export const EMISIONES_DEL_LIBRO = {
  titulo: 'Emisiones del período',
  vacio: 'Este período todavía no se ha emitido con folios.',
  vacioAyuda: 'Revise el borrador y, cuando esté listo, use «Emitir con folios».',
  copia: 'Descargar copia',
  copiaAyuda: 'La copia es el mismo archivo con los mismos folios: no gasta hojas.',
  sustituida: 'Sustituida',
  vigente: 'Vigente',
  ultimoFolio: 'Último folio usado',
  sinFolios: 'Ninguno todavía',
} as const;

export const VENTANA_DE_EMISION = {
  titulo: 'Emitir el libro con folios',
  motivo: 'Motivo de la nueva emisión',
  motivoAyuda: 'Este período ya se emitió. Explique por qué lo emite otra vez (por ejemplo, se corrigió un documento).',
  confirmar: 'Emitir y gastar folios',
  cancelar: 'Cancelar',
} as const;

export const VENTANA_DE_FOLIO = {
  titulo: 'Corregir el último folio',
  explicacion:
    'Úselo cuando las hojas habilitadas en la SAT no coinciden con las que Arrancar tiene contadas: por ejemplo, si la empresa viene de otro sistema o de hojas usadas a mano. La siguiente emisión empezará en el folio siguiente al que escriba.',
  folio: 'Último folio usado',
  folioAyuda: 'Escriba 0 si no ha usado ninguna hoja. No puede ser menor que lo ya emitido en Arrancar.',
  motivo: 'Motivo de la corrección',
  guardar: 'Guardar folio',
} as const;

/** Qué es cada tipo de libro, para el encabezado. */
export const DESCRIPCION_DEL_TIPO_DE_LIBRO: Record<TipoDeLibro, string> = {
  general: 'Libro con débito fiscal',
  de_ingresos: 'Libro de ingresos (sin débito fiscal)',
  primario_pecuario: 'Ventas locales y exportaciones',
};

export const AYUDA_DEL_TIPO_DE_LIBRO: Record<TipoDeLibro, string> = {
  general: 'El IVA débito fiscal va separado de lo vendido. Las notas de crédito restan y las de débito suman.',
  de_ingresos: 'Este régimen no lleva débito fiscal: el libro muestra lo ingresado en el mes, sin IVA.',
  primario_pecuario: 'Las ventas locales y las exportaciones van por separado, como las pide el ICT.',
};

export const AYUDA_DE_LAS_FILAS =
  'Las filas en rojo restan (notas de crédito). Los documentos anulados por el emisor (SAT o talonario) salen en cero; ' +
  'los anulados por error de captura o porque no eran de la empresa no salen y su número queda libre. Las notas de ' +
  'abono van al final, como anexo, y no suman a ningún total.';

export const SIN_TIPO_DTE = 'Sin código de la SAT';

export const CIFRAS_DE_LA_DECLARACION = {
  titulo: 'Cifras para la declaración',
  debito: 'IVA débito fiscal del período',
  debitoAyuda: 'Sin facturas especiales recibidas ni notas de abono.',
  operaciones: 'Operaciones del período',
  operacionesAyuda: 'Facturas y notas de crédito y de débito, sin notas de abono, recibos ni facturas especiales.',
  anulados: 'Documentos anulados que salen en cero',
  enlace: 'Ver los datos para el SAT-2237',
} as const;
