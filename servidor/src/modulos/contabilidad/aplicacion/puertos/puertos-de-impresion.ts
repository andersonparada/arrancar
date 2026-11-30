import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { HojaImpresa } from '../../dominio/impresion/documento-impreso.js';
import type { EstadoDeFolios } from '../../dominio/impresion/habilitacion-de-folios.js';
import type { Libro, ModoDeImpresion } from '../../dominio/impresion/libros.js';
import type { ClaveDePeriodo } from '../../dominio/periodo.js';
import type { EstadosParaImprimir } from '../casos-uso/impresion/documento-de-estados.js';
import type { FirmantesDto, LibroDeInventariosDto } from '../dto/estados.dto.js';
import type { MayorDeCuentaDto, PartidaDelDiarioDto } from '../dto/reporte.dto.js';

/** Los folios de un libro tal como están guardados. */
export interface FoliosDelLibro extends EstadoDeFolios {
  libro: Libro;
}

/** Los folios de cada libro: el último usado y la habilitación vigente. Corre en la transacción de la empresa activa. */
export interface RepositorioDeFolios {
  /** Crea la fila del libro si no existe y la bloquea hasta el fin de la transacción: las impresiones se ordenan. */
  bloquear(empresaId: string, libro: Libro): Promise<FoliosDelLibro>;
  /** Las filas que existen. */
  listar(): Promise<FoliosDelLibro[]>;
  guardar(empresaId: string, folios: FoliosDelLibro): Promise<void>;
}

/** Una impresión en definitivo, tal como quedó guardada. */
export interface Impresion {
  id: string;
  libro: Libro;
  ejercicio: number;
  desdeMes: number;
  hastaMes: number;
  modo: ModoDeImpresion;
  folioDesde: number;
  folioHasta: number;
  paginas: number;
  archivoId: string;
  anexoArchivoId: string | null;
  constanciaArchivoId: string | null;
  versionDePlantilla: number;
  resolucionDeHabilitacion: string | null;
  firmantes: FirmantesDto | null;
  anuladaEn: Date | null;
  anuladaPor: string | null;
  motivo: string | null;
  creadoEn: Date;
  creadoPor: string | null;
}

export type ImpresionNueva = Pick<
  Impresion,
  | 'libro'
  | 'ejercicio'
  | 'desdeMes'
  | 'hastaMes'
  | 'modo'
  | 'folioDesde'
  | 'folioHasta'
  | 'paginas'
  | 'archivoId'
  | 'anexoArchivoId'
  | 'versionDePlantilla'
  | 'resolucionDeHabilitacion'
  | 'firmantes'
>;

export interface DatosDeAnulacion {
  anuladaEn: Date;
  anuladaPor: string;
  motivo: string;
  constanciaArchivoId: string;
}

/** Las impresiones en definitivo: solo se agregan; anular una la marca, nunca se borra. */
export interface RepositorioDeImpresiones {
  agregar(empresaId: string, impresion: ImpresionNueva): Promise<Impresion>;
  buscar(id: string): Promise<Impresion | null>;
  /** La impresión bloqueada hasta el fin de la transacción: dos anulaciones no se cruzan. */
  buscarParaAnular(id: string): Promise<Impresion | null>;
  /** De la más nueva a la más vieja. */
  listar(): Promise<Impresion[]>;
  /** Una impresión vigente del libro y el ejercicio que ya cubre alguno de esos meses. */
  vigenteQueSeCruza(datos: {
    libro: Libro;
    ejercicio: number;
    desdeMes: number;
    hastaMes: number;
  }): Promise<Impresion | null>;
  /** El mayor folio que el libro ha impreso (anuladas incluidas: un folio no se reusa); 0 si ninguno. */
  mayorFolioImpreso(libro: Libro): Promise<number>;
  marcarAnulada(id: string, datos: DatosDeAnulacion): Promise<void>;
  /** El último mes impreso en definitivo del Libro Diario (el de mayor ejercicio y mes), de las vigentes. */
  ultimoMesDelDiario(): Promise<ClaveDePeriodo | null>;
}

/** Las partidas del Diario de un rango de meses del ejercicio (1 a 13), en el orden de V-1, para imprimirlas. */
export interface ConsultasDelDiarioPorMeses {
  /** Contabilizadas y anuladas con sus líneas; pide una más que `tope` para saber si se pasa. */
  partidas(datos: {
    ejercicio: number;
    desdeMes: number;
    hastaMes: number;
    tope: number;
  }): Promise<PartidaDelDiarioDto[]>;
}

/** El saldo de la puente de apertura al corte (Debe − Haber, en centavos); 0 si no hay cuenta enlazada. */
export interface SaldoDeLaPuente {
  alCorte(corte: string): Promise<number>;
}

/** Lo que dicen las partidas, las cuentas y los estados para armar las hojas de cada libro. */
export interface LectorDeLibros {
  diario(
    operador: Operador,
    datos: { ejercicio: number; desdeMes: number; hastaMes: number },
  ): Promise<PartidaDelDiarioDto[]>;
  mayor(
    operador: Operador,
    datos: { ejercicio: number; desdeMes: number; hastaMes: number },
  ): Promise<MayorDeCuentaDto[]>;
  inventarios(operador: Operador, ejercicio: number): Promise<LibroDeInventariosDto>;
  estados(
    operador: Operador,
    datos: { ejercicio: number; desdeMes: number; hastaMes: number },
  ): Promise<EstadosParaImprimir>;
}

/** Cómo se rotula la primera línea de las hojas: con folio, copia, anexo o constancia. */
export type SelloDelPdf =
  | { tipo: 'folio'; primerFolio: number }
  | { tipo: 'copia' }
  | { tipo: 'anexo'; folios: string }
  | { tipo: 'constancia' };

/** Todo lo que lleva el PDF; las hojas ya vienen repartidas por el dominio. */
export interface DatosDelPdfDeLibro {
  empresa: { nombre: string; nit: string | null };
  /** El nombre legal del libro o el título del documento. */
  titulo: string;
  subtitulos: string[];
  hojas: HojaImpresa[];
  sello: SelloDelPdf;
  /** La resolución de habilitación que rotula cada hoja. */
  resolucion: string | null;
  /** Una nota en rojo en cada hoja (por ejemplo, la diferencia de la puente en una copia). */
  leyenda: string | null;
}

/** Dibuja el PDF del libro; la aplicación no sabe con qué librería. */
export interface GeneradorDePdfDeLibros {
  generar(datos: DatosDelPdfDeLibro): Promise<Buffer>;
}

/** Nombre y NIT de la empresa que encabezan las hojas (orden `empresas.obtener_datos_de_empresa`). */
export interface IdentidadDeLaEmpresa {
  datos(operador: Operador): Promise<{ nombre: string; nit: string | null }>;
}
