import type { RespuestaSobreLasVentas } from '@/modulos/core/utilidades/ventas-anotadas';
import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { ClaseFiscal, DestinoDeDocumento, TipoDeIdentificacion, TipoDeLinea } from './documentos.api';

export type EstadoDeDte = 'pendiente' | 'registrado' | 'descartado' | 'bloqueado';
export type EstadoDeDteEnLaSat = 'vigente' | 'anulado';
export type MotivoDeBloqueo =
  'registrado_en_otra_empresa' | 'anterior_a_la_fecha_de_inicio' | 'factura_especial_de_compra';
/** Lo que se guarda en el borrador: `ninguno` es «sin cartera». */
export type DestinoDelBorrador = DestinoDeDocumento | 'ninguno';

/** Lo que el usuario completó de una fila; `null` es «sin completar» (se usa la propuesta). */
export interface BorradorDeDte {
  clienteId: string | null;
  conceptoDeIngresoId: string | null;
  tipoDeLinea: TipoDeLinea | null;
  claseFiscal: ClaseFiscal | null;
  destino: DestinoDelBorrador | null;
  documentoAfectadoId: string | null;
}

/** Lo que se usaría si el usuario no cambia nada; solo en las filas pendientes. */
export interface PropuestaDeDte {
  /** `null`: cliente nuevo (o consumidor final). */
  clienteId: string | null;
  conceptoDeIngresoId: string | null;
  tipoDeLinea: TipoDeLinea | null;
  claseFiscal: ClaseFiscal;
  localidadId: string | null;
}

/** Una fila de la bandeja; el dinero viaja como texto con dos decimales. */
export interface DteEmitido {
  id: string;
  autorizacionFel: string;
  tipoDte: string;
  serie: string;
  numero: string;
  fechaEmision: string;
  nitEmisor: string;
  codigoDeEstablecimiento: number | null;
  tipoDeIdentificacion: TipoDeIdentificacion;
  nitReceptor: string;
  nombreReceptor: string;
  total: string;
  iva: string;
  otrosImpuestos: string;
  otrosImpuestosDetalle: Record<string, string>;
  moneda: string;
  estadoSat: EstadoDeDteEnLaSat;
  anuladoEnLaSatEl: string | null;
  loteId: string;
  estado: EstadoDeDte;
  documentoId: string | null;
  motivoDeDescarte: string | null;
  descartadoEn: string | null;
  motivoDeBloqueo: MotivoDeBloqueo | null;
  restaurable: boolean;
  borrador: BorradorDeDte;
  propuesta: PropuestaDeDte | null;
}

export interface PaginaDeDteEmitidos {
  elementos: DteEmitido[];
  total: number;
  pagina: number;
  limite: number;
}

/** Lo que se pide a la bandeja; lo que falta no filtra. `desde` y `hasta` miden la fecha de emisión. */
export interface ConsultaDeDteEmitidos {
  estado?: EstadoDeDte;
  desde?: string;
  hasta?: string;
  busqueda?: string;
  tipoDte?: string;
  estadoSat?: EstadoDeDteEnLaSat;
  pagina?: number;
  limite?: number;
  [clave: string]: string | number | boolean | undefined;
}

export type CampoConPropuesta = 'clienteId' | 'conceptoDeIngresoId' | 'claseFiscal';

export interface PeticionDeCompletar {
  ids: string[];
  /** Los campos que no vienen no se tocan y `null` los deja sin completar. */
  cambios: Partial<BorradorDeDte>;
  aplicarPropuestas: CampoConPropuesta[];
}

/** Cómo se creará el cliente nuevo de un NIT: lo que el usuario confirmó. */
export type ClienteNuevoPedido =
  | { tipoDePersona: 'individual'; nombres: string; apellidos?: string }
  | { tipoDePersona: 'juridica'; razonSocial: string };

export interface PeticionDeRegistro {
  ids: string[];
  /** Por NIT del receptor, tal como viene en la fila. */
  clientesNuevos: Record<string, ClienteNuevoPedido>;
  /** Lo contestado sobre las ventas ya anotadas sin factura. */
  respuestas?: (RespuestaSobreLasVentas & { id: string })[];
}

export interface ErrorDeFila {
  codigo: string;
  mensaje: string;
  detalles?: unknown;
}

/** Una fila registrada (su documento y los avisos del registro) o el error que la dejó pendiente. */
export type ResultadoDeRegistro =
  { id: string; documentoId: string; avisos: string[] } | { id: string; error: ErrorDeFila };

/** Una fila del archivo que no entró a la bandeja, con el motivo. */
export interface RechazoDeLote {
  fila: number;
  autorizacion: string | null;
  motivo: string;
  detalle: string;
}

/** El resumen de una carga del archivo de la SAT (nunca se guarda el archivo). */
export interface LoteDeDte {
  id: string;
  formato: 'xlsx' | 'xls' | 'csv';
  nombreDelArchivo: string;
  emisionDesde: string | null;
  emisionHasta: string | null;
  filasLeidas: number;
  filasNuevas: number;
  filasActualizadas: number;
  filasSinCambio: number;
  filasRechazadas: number;
  anuladasEnLaSat: number;
  /** Hasta 1,000; el total está en `filasRechazadas`. */
  rechazos: RechazoDeLote[];
  encabezadosNoReconocidos: string[];
}

export interface ResultadoDeImportarDte {
  lote: LoteDeDte;
  avisos: string[];
}

const RUTA = '/libro-de-ventas/dte-emitidos';

/** La bandeja de DTE emitidos de la SAT: ver, completar, registrar en lote, descartar y restaurar. */
export class ApiDteEmitidos {
  constructor(private readonly http: ClienteHttp) {}

  listar(consulta: ConsultaDeDteEmitidos) {
    return this.http.obtener<PaginaDeDteEmitidos>(RUTA, consulta);
  }

  completar(peticion: PeticionDeCompletar) {
    return this.http.modificar<{ elementos: DteEmitido[] }>(RUTA, peticion);
  }

  registrar(peticion: PeticionDeRegistro) {
    return this.http.crear<{ resultados: ResultadoDeRegistro[] }>(`${RUTA}/registrar`, peticion);
  }

  descartar(ids: string[], motivo: string) {
    return this.http.crear<{ elementos: DteEmitido[] }>(`${RUTA}/descartar`, { ids, motivo });
  }

  restaurar(id: string) {
    return this.http.crear<DteEmitido>(`${RUTA}/${id}/restaurar`);
  }

  /** Carga el archivo de la SAT (.xls, .xlsx o CSV): todo o nada; responde el lote y sus avisos. */
  importar(archivo: File) {
    return this.http.subir<ResultadoDeImportarDte>(`${RUTA}/importar`, archivo);
  }
}

export const apiDteEmitidos = new ApiDteEmitidos(clienteHttp);
