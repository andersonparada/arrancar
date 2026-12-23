/** Las listas cerradas y los datos de un contrato de tenencia (`docs/modulos/diseno-parcelas.md` §3.5). */
export const CLASES_DE_CONTRATO = ['arrendamiento', 'usufructo', 'comodato', 'aparceria', 'otro'] as const;
export type ClaseDeContrato = (typeof CLASES_DE_CONTRATO)[number];

/** `recibido`: la empresa usa la tierra de otro; `otorgado`: la empresa cede la suya. */
export const LADOS_DE_CONTRATO = ['recibido', 'otorgado'] as const;
export type LadoDeContrato = (typeof LADOS_DE_CONTRATO)[number];

export const FORMAS_DE_RENTA = ['dinero', 'especie_cantidad', 'especie_porcentaje'] as const;
export type FormaDeRenta = (typeof FORMAS_DE_RENTA)[number];

export const PERIODICIDADES_DE_RENTA = [
  'mensual',
  'bimestral',
  'trimestral',
  'semestral',
  'anual',
  'por_cosecha',
  'unica',
] as const;
export type PeriodicidadDeRenta = (typeof PERIODICIDADES_DE_RENTA)[number];

export const QUIENES_PAGAN_EL_IUSI = ['arrendador', 'arrendatario'] as const;
export type QuienPagaElIusi = (typeof QUIENES_PAGAN_EL_IUSI)[number];

export const TIPOS_DE_DOCUMENTO_DE_CONTRATO = [
  'escritura_publica',
  'documento_privado',
  'documento_privado_legalizado',
  'verbal',
] as const;
export type TipoDeDocumentoDeContrato = (typeof TIPOS_DE_DOCUMENTO_DE_CONTRATO)[number];

export type EstadoDeContrato = 'vigente' | 'terminado' | 'anulado';

/** La renta pactada. Todo es nulo en un comodato o un usufructo gratuito. */
export interface RentaDeContrato {
  formaDeRenta: FormaDeRenta | null;
  periodicidad: PeriodicidadDeRenta | null;
  /** Dinero como texto con dos decimales. */
  montoPorPeriodo: string | null;
  moneda: string | null;
  montoIncluyeIva: boolean | null;
  cantidadPorPeriodo: string | null;
  unidadDeEspecie: string | null;
  porcentajeDeCosecha: string | null;
  producto: string | null;
  /** El artículo de Inventarios que se entrega; solo en especie y opcional. */
  articuloId: string | null;
  /** La unidad de Inventarios de la cantidad; solo en `especie_cantidad` y opcional. */
  unidadDeEspecieId: string | null;
  diaDeVencimiento: number | null;
  mesesDeRentaAnticipada: number;
}

/** El papel que respalda el contrato y su inscripción en el registro. */
export interface DocumentacionDeContrato {
  tipoDeDocumento: TipoDeDocumentoDeContrato | null;
  documento: string | null;
  inscrito: boolean;
  fechaDeInscripcion: string | null;
  datosDeInscripcion: string | null;
}

/** Lo que escribe el usuario, sin las parcelas (van aparte). */
export interface DatosDeContrato extends RentaDeContrato, DocumentacionDeContrato {
  localidadId: string;
  clase: ClaseDeContrato;
  lado: LadoDeContrato;
  contraparteId: string;
  fechaDeInicio: string;
  /** El último día del contrato; nulo si es indefinido. */
  fechaDeFin: string | null;
  prorrogaAutomatica: boolean;
  iusiACargoDe: QuienPagaElIusi;
  observaciones: string | null;
}

/** Una parcela cubierta por el contrato y, si cubre solo una parte, sus m². */
export interface ParcelaDelContrato {
  parcelaId: string;
  superficieM2: string | null;
}
