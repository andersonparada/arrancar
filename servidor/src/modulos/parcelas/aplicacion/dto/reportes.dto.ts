import type {
  ClaseDeContrato,
  FormaDeRenta,
  LadoDeContrato,
  PeriodicidadDeRenta,
  QuienPagaElIusi,
} from '../../dominio/datos-de-contrato.js';
import type { EstadoDeCuota } from '../../dominio/cuota-de-renta.js';
import type { FilaDeSuperficie } from '../../dominio/superficie-por-localidad-y-uso.js';
import type { TotalDeRenta } from '../../dominio/totales-de-renta.js';

/** Todo reporte avisa si el operador solo ve las localidades que se le asignaron (el encabezado lo dice). */
export interface EncabezadoDeReporte {
  soloLocalidadesAsignadas: boolean;
}

export interface ReporteDeSuperficieDto extends EncabezadoDeReporte {
  fecha: string;
  filas: FilaDeSuperficie[];
  /** Lo que el lector debe saber para no malinterpretar las cifras (madres medidas con subparcelas sin medición). */
  notas: string[];
}

/** Un período de uso de una parcela, con su parcela y su localidad. */
export interface FilaDeHistorialDeUsoDto {
  parcelaId: string;
  parcelaCodigo: string;
  parcelaNombre: string;
  localidadNombre: string;
  uso: string;
  detalle: string | null;
  desde: string;
  hasta: string | null;
  licenciaInab: string | null;
}

export interface ReporteDeHistorialDeUsosDto extends EncabezadoDeReporte {
  desde: string | null;
  hasta: string | null;
  filas: FilaDeHistorialDeUsoDto[];
}

/** Un contrato que rige en la fecha del reporte. */
export interface FilaDeContratoDeReporteDto {
  contratoId: string;
  numero: number;
  anio: number;
  localidadNombre: string;
  clase: ClaseDeContrato;
  lado: LadoDeContrato;
  contraparte: string;
  parcelas: string;
  superficieM2: string;
  formaDeRenta: FormaDeRenta | null;
  periodicidad: PeriodicidadDeRenta | null;
  montoPorPeriodo: string | null;
  moneda: string | null;
  cantidadPorPeriodo: string | null;
  unidadDeEspecie: string | null;
  porcentajeDeCosecha: string | null;
  producto: string | null;
  fechaDeInicio: string;
  fechaDeFin: string | null;
  inscrito: boolean;
  debeInscribirse: boolean;
  vencePronto: boolean;
  iusiACargoDe: QuienPagaElIusi;
}

export interface ReporteDeContratosDto extends EncabezadoDeReporte {
  fecha: string;
  filas: FilaDeContratoDeReporteDto[];
}

/** Una cuota del calendario, con su contrato. */
export interface FilaDeRentaDeReporteDto {
  cuotaId: string;
  contratoNumero: number;
  contratoAnio: number;
  contraparte: string;
  lado: LadoDeContrato;
  localidadNombre: string;
  numero: number;
  vencimiento: string;
  estado: EstadoDeCuota;
  monto: string | null;
  moneda: string | null;
  cantidad: string | null;
  unidadDeEspecie: string | null;
  producto: string | null;
  porcentajeDeCosecha: string | null;
  referencia: string | null;
}

export interface ReporteDeCalendarioDeRentasDto extends EncabezadoDeReporte {
  desde: string | null;
  hasta: string | null;
  filas: FilaDeRentaDeReporteDto[];
  totales: TotalDeRenta[];
}

/** El valor vigente de una de las dos series de un inmueble, con la antigüedad de su avalúo a la fecha del reporte. */
export interface ValorDeReporteDto {
  vigenteDesde: string;
  origen: string;
  valorTerreno: string | null;
  valorConstrucciones: string | null;
  valorCultivosPermanentes: string | null;
  valorTotal: string;
  documento: string | null;
  antiguedadEnMeses: number;
}

/** Quién paga el IUSI según un contrato que rige sobre una parcela del inmueble. */
export interface PagadorDelIusiDto {
  contratoNumero: number;
  contratoAnio: number;
  clase: ClaseDeContrato;
  lado: LadoDeContrato;
  contraparte: string;
  iusiACargoDe: QuienPagaElIusi;
}

export interface FilaDeInmuebleDeReporteDto {
  inmuebleId: string;
  nombre: string;
  situacionRegistral: 'inscrito' | 'posesorio';
  /** «General, finca 123, folio 45, libro 6E»; vacío si es posesorio. */
  matricula: string;
  titularidad: 'propia' | 'copropiedad' | 'de_tercero';
  matriculaFiscal: string | null;
  codigoCatastral: string | null;
  localidadNombre: string | null;
  valorDeMatriculaFiscal: ValorDeReporteDto | null;
  valorDeCatastroMunicipal: ValorDeReporteDto | null;
  /** La del valor de matrícula fiscal vigente. */
  categoriaIusi: string | null;
  pagadoresDelIusi: PagadorDelIusiDto[];
}

export interface ReporteDeInmueblesYValoresDto extends EncabezadoDeReporte {
  fecha: string;
  filas: FilaDeInmuebleDeReporteDto[];
}

/** Una parcela activa con datos incompletos. */
export interface FilaDeParcelaIncompletaDto {
  parcelaId: string;
  codigo: string;
  nombre: string;
  localidadNombre: string;
  sinInmueble: boolean;
  sinMedicion: boolean;
}

export interface ReporteDeParcelasIncompletasDto extends EncabezadoDeReporte {
  filas: FilaDeParcelaIncompletaDto[];
}
