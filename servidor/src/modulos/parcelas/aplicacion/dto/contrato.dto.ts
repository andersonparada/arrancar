import type {
  ClaseDeContrato,
  DatosDeContrato,
  EstadoDeContrato,
  FormaDeRenta,
  LadoDeContrato,
  ParcelaDelContrato,
  PeriodicidadDeRenta,
  QuienPagaElIusi,
  TipoDeDocumentoDeContrato,
} from '../../dominio/datos-de-contrato.js';
import type { CuotaDeRentaDto } from './cuota.dto.js';

/** Una parcela cubierta por el contrato, con su código y nombre para mostrarla. */
export interface ParcelaDeContratoDto {
  parcelaId: string;
  codigo: string;
  nombre: string;
  /** Los m² que cubre, si es solo una parte; `null` si cubre toda la parcela. */
  superficieM2: string | null;
}

/** Contrato de tenencia tal como lo ve el usuario. El dinero viaja como texto. */
export interface ContratoDto {
  id: string;
  numero: number;
  anioDeNumero: number;
  localidadId: string;
  localidadNombre: string;
  clase: ClaseDeContrato;
  lado: LadoDeContrato;
  contraparteId: string;
  contraparte: string;
  fechaDeInicio: string;
  fechaDeFin: string | null;
  prorrogaAutomatica: boolean;
  formaDeRenta: FormaDeRenta | null;
  periodicidad: PeriodicidadDeRenta | null;
  montoPorPeriodo: string | null;
  moneda: string | null;
  montoIncluyeIva: boolean | null;
  cantidadPorPeriodo: string | null;
  unidadDeEspecie: string | null;
  porcentajeDeCosecha: string | null;
  producto: string | null;
  articuloId: string | null;
  articuloNombre: string | null;
  unidadDeEspecieId: string | null;
  unidadDeEspecieNombre: string | null;
  diaDeVencimiento: number | null;
  mesesDeRentaAnticipada: number;
  iusiACargoDe: QuienPagaElIusi;
  tipoDeDocumento: TipoDeDocumentoDeContrato | null;
  documento: string | null;
  /** El documento escaneado, si ya se subió: solo se abre por la ruta del contrato. */
  archivoId: string | null;
  inscrito: boolean;
  fechaDeInscripcion: string | null;
  datosDeInscripcion: string | null;
  estado: EstadoDeContrato;
  fechaDeTerminacion: string | null;
  motivoDeTerminacion: string | null;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  observaciones: string | null;
  parcelas: ParcelaDeContratoDto[];
  /** Debe inscribirse en el registro (lo calcula la regla de inscripción; nunca bloquea). */
  debeInscribirse: boolean;
}

/** Una división que el contrato cubre por incluir completo a su terreno («Lotes que cubre»). */
export interface DivisionCubiertaDto {
  parcelaId: string;
  madreId: string;
  codigo: string;
  nombre: string;
  /** El contrato más cercano que hoy manda en ella en vez de este; nulo si manda este. */
  mandaOtro: { contratoId: string; numero: number; hasta: string | null } | null;
}

/** Un contrato de un terreno de arriba que cubre a la división de la ficha. */
export interface ContratoQueCubreDto {
  contrato: ContratoDto;
  terrenoNombre: string;
  situacion: 'rige' | 'por_empezar' | 'vencido';
  /** El contrato más cercano que hoy manda en la división en vez de este; nulo si manda este. */
  mandaOtro: DivisionCubiertaDto['mandaOtro'];
}

/** La ficha: el contrato con sus avisos y las notas fijas. */
export interface FichaDeContratoDto extends ContratoDto {
  /** Avisos que no bloquean: la inscripción, la escritura pública, otro contrato recibido sobre la misma parcela. */
  avisos: string[];
  /** Las divisiones activas que cubre un contrato recibido y no anulado. */
  divisiones: DivisionCubiertaDto[];
  /** Las notas fijas fiscales y de ayuda. */
  notas: string[];
  /** El calendario de rentas, en orden. */
  cuotas: CuotaDeRentaDto[];
}

/** Lo que se recibe para registrar un contrato. */
export interface SolicitudDeContrato extends DatosDeContrato {
  parcelas: ParcelaDelContrato[];
  /** Con un contrato otorgado, abre el uso `cedida_a_terceros` de sus parcelas desde su inicio. */
  abrirUsoCedido: boolean;
}

/** Lo que se recibe para cambiar un contrato vigente (la localidad, la clase y el lado no cambian). */
export type CambioDeContrato = Omit<SolicitudDeContrato, 'abrirUsoCedido'> & {
  /** Quien edita dice que la unidad escrita de otro modo es la misma de la renta ya devengada. */
  confirmarMismaUnidad?: boolean | undefined;
};

export interface SolicitudDeTerminacion {
  fecha: string;
  motivo: string;
}

export interface SolicitudDeAnulacionDeContrato {
  motivo: string;
}

/** Los filtros de la lista. */
export interface FiltrosDeContratos {
  localidadId?: string;
  lado?: LadoDeContrato;
  clase?: ClaseDeContrato;
  estado?: EstadoDeContrato;
  parcelaId?: string;
  contraparteId?: string;
  /** Los que terminan a más tardar ese día (para «por vencer»). */
  venceAntesDe?: string;
  texto?: string;
}
