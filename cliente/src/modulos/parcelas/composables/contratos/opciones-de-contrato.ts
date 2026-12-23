import type {
  ClaseDeContrato,
  EstadoDeContrato,
  FormaDeRenta,
  LadoDeContrato,
  PeriodicidadDeRenta,
  QuienPagaElIusi,
  TipoDeDocumentoDeContrato,
} from '../../servicios/contratos.api';

/** Los nombres con que se ven las listas cerradas de un contrato de tenencia. */
export const OPCIONES_DE_CLASE: Record<ClaseDeContrato, string> = {
  arrendamiento: 'Arrendamiento',
  usufructo: 'Usufructo',
  comodato: 'Comodato',
  aparceria: 'Aparcería o medianía',
  otro: 'Otro',
};

export const OPCIONES_DE_LADO: Record<LadoDeContrato, string> = {
  recibido: 'Recibido: la empresa usa la tierra de otro',
  otorgado: 'Otorgado: la empresa cede la suya',
};

/** El lado en corto, para tarjetas y fichas. */
export const LADOS_EN_CORTO: Record<LadoDeContrato, string> = { recibido: 'Recibido', otorgado: 'Otorgado' };

export const OPCIONES_DE_FORMA_DE_RENTA: Record<FormaDeRenta, string> = {
  dinero: 'En dinero',
  especie_cantidad: 'Con cosecha: una cantidad de producto',
  especie_porcentaje: 'Con cosecha: un porcentaje de lo cosechado',
};

export const OPCIONES_DE_PERIODICIDAD: Record<PeriodicidadDeRenta, string> = {
  mensual: 'Mensual',
  bimestral: 'Bimestral',
  trimestral: 'Trimestral',
  semestral: 'Semestral',
  anual: 'Anual',
  por_cosecha: 'Por cosecha',
  unica: 'Única',
};

export const OPCIONES_DE_IUSI: Record<QuienPagaElIusi, string> = {
  arrendador: 'El arrendador (lo normal)',
  arrendatario: 'El arrendatario, por pacto',
};

export const OPCIONES_DE_DOCUMENTO: Record<TipoDeDocumentoDeContrato, string> = {
  escritura_publica: 'Escritura pública',
  documento_privado: 'Documento privado',
  documento_privado_legalizado: 'Documento privado con firmas legalizadas',
  verbal: 'Verbal (sin documento)',
};

export const OPCIONES_DE_ESTADO: Record<EstadoDeContrato, string> = {
  vigente: 'Vigente',
  terminado: 'Terminado',
  anulado: 'Anulado',
};
