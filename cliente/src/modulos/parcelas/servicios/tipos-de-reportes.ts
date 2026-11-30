/** Lo que devuelve cada reporte de Parcelas (espejo de `reportes.dto.ts` del servidor). */

/** Todo reporte avisa si el operador solo ve las localidades que se le asignaron. */
export interface EncabezadoDeReporte {
  soloLocalidadesAsignadas: boolean;
  /** Lo que hay que saber para leer bien las cifras (el reporte de superficie las trae). */
  notas?: string[];
}

export interface FilaDeSuperficie {
  localidadId: string;
  localidadNombre: string;
  uso: string | null;
  esTotal: boolean;
  parcelas: number;
  totalM2: string;
  utilM2: string;
  totalHa: string;
  utilHa: string;
  totalMz: string;
  utilMz: string;
}

export interface ReporteDeSuperficie extends EncabezadoDeReporte {
  fecha: string;
  filas: FilaDeSuperficie[];
}

export interface FilaDeHistorialDeUso {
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

export interface ReporteDeHistorialDeUsos extends EncabezadoDeReporte {
  desde: string | null;
  hasta: string | null;
  filas: FilaDeHistorialDeUso[];
}

export interface FilaDeContratoDeReporte {
  contratoId: string;
  numero: number;
  anio: number;
  localidadNombre: string;
  clase: string;
  lado: string;
  contraparte: string;
  parcelas: string;
  superficieM2: string;
  formaDeRenta: string | null;
  periodicidad: string | null;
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
  iusiACargoDe: string;
}

export interface ReporteDeContratos extends EncabezadoDeReporte {
  fecha: string;
  filas: FilaDeContratoDeReporte[];
}

export interface FilaDeRentaDeReporte {
  cuotaId: string;
  contratoNumero: number;
  contratoAnio: number;
  contraparte: string;
  lado: string;
  localidadNombre: string;
  numero: number;
  vencimiento: string;
  estado: string;
  monto: string | null;
  moneda: string | null;
  cantidad: string | null;
  unidadDeEspecie: string | null;
  producto: string | null;
  porcentajeDeCosecha: string | null;
  referencia: string | null;
}

export interface TotalDeRenta {
  tipo: 'moneda' | 'especie';
  etiqueta: string;
  pendiente: string;
  documentada: string;
  omitida: string;
}

export interface ReporteDeCalendarioDeRentas extends EncabezadoDeReporte {
  desde: string | null;
  hasta: string | null;
  filas: FilaDeRentaDeReporte[];
  totales: TotalDeRenta[];
}

export interface ValorDeReporte {
  vigenteDesde: string;
  origen: string;
  valorTerreno: string | null;
  valorConstrucciones: string | null;
  valorCultivosPermanentes: string | null;
  valorTotal: string;
  documento: string | null;
  antiguedadEnMeses: number;
}

export interface PagadorDelIusi {
  contratoNumero: number;
  contratoAnio: number;
  clase: string;
  lado: string;
  contraparte: string;
  iusiACargoDe: string;
}

export interface FilaDeInmuebleDeReporte {
  inmuebleId: string;
  nombre: string;
  situacionRegistral: 'inscrito' | 'posesorio';
  matricula: string;
  titularidad: string;
  matriculaFiscal: string | null;
  codigoCatastral: string | null;
  localidadNombre: string | null;
  valorDeMatriculaFiscal: ValorDeReporte | null;
  valorDeCatastroMunicipal: ValorDeReporte | null;
  categoriaIusi: string | null;
  pagadoresDelIusi: PagadorDelIusi[];
}

export interface ReporteDeInmueblesYValores extends EncabezadoDeReporte {
  fecha: string;
  filas: FilaDeInmuebleDeReporte[];
}

export interface FilaDeParcelaIncompleta {
  parcelaId: string;
  codigo: string;
  nombre: string;
  localidadNombre: string;
  sinInmueble: boolean;
  sinMedicion: boolean;
}

export interface ReporteDeParcelasIncompletas extends EncabezadoDeReporte {
  filas: FilaDeParcelaIncompleta[];
}

/** Lo que devuelve cada reporte, por su clave. */
export interface ReportesDeParcelas {
  superficie: ReporteDeSuperficie;
  historialDeUsos: ReporteDeHistorialDeUsos;
  contratos: ReporteDeContratos;
  calendarioDeRentas: ReporteDeCalendarioDeRentas;
  inmueblesYValores: ReporteDeInmueblesYValores;
  parcelasIncompletas: ReporteDeParcelasIncompletas;
}
