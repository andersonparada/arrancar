/** Cómo se llama cada valor de las listas cerradas de Parcelas. */

export const ETIQUETAS_DE_USO: Record<string, string> = {
  pastoreo: 'Pastoreo',
  cultivo_anual: 'Cultivo anual',
  cultivo_permanente: 'Cultivo permanente',
  plantacion_forestal: 'Plantación forestal',
  bosque: 'Bosque',
  conservacion: 'Conservación',
  infraestructura: 'Infraestructura',
  cedida_a_terceros: 'Cedida a terceros',
  sin_uso: 'Sin uso',
  otro: 'Otro',
};

export const ETIQUETAS_DE_LADO: Record<string, string> = {
  recibido: 'Recibido (usamos tierra ajena)',
  otorgado: 'Otorgado (cedemos la nuestra)',
};

export const ETIQUETAS_DE_CLASE: Record<string, string> = {
  arrendamiento: 'Arrendamiento',
  usufructo: 'Usufructo',
  comodato: 'Comodato',
  aparceria: 'Aparcería',
  otro: 'Otro',
};

export const ETIQUETAS_DE_ESTADO_DE_CUOTA: Record<string, string> = {
  pendiente: 'Pendiente',
  documentada: 'Documentada',
  omitida: 'Omitida',
};

export const ETIQUETAS_DE_TITULARIDAD: Record<string, string> = {
  propia: 'Propia',
  copropiedad: 'Copropiedad',
  de_tercero: 'De un tercero',
};

export const ETIQUETAS_DE_PERIODICIDAD: Record<string, string> = {
  mensual: 'mes',
  bimestral: 'bimestre',
  trimestral: 'trimestre',
  semestral: 'semestre',
  anual: 'año',
  por_cosecha: 'cosecha',
  unica: 'pago único',
};

export const ETIQUETAS_DE_PAGADOR_DEL_IUSI: Record<string, string> = {
  arrendador: 'Arrendador',
  arrendatario: 'Arrendatario',
};

export const ETIQUETAS_DE_ORIGEN_DE_VALOR: Record<string, string> = {
  matricula_fiscal: 'Matrícula fiscal',
  catastro_municipal: 'Catastro municipal',
};

/** La etiqueta de un valor, o el valor tal cual si no está en la lista. */
export const etiquetaDe = (etiquetas: Record<string, string>, valor: string): string => etiquetas[valor] ?? valor;
