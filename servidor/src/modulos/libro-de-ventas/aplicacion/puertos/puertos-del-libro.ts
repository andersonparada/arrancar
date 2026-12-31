import type { FacturaDeOtroMes } from '../../dominio/libro/factura-de-otro-mes.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { DocumentoDelLibro } from '../../dominio/libro/documento-del-libro.js';
import type { LibroPaginado } from '../../dominio/libro/paginacion-del-libro.js';
import type { LibroDelPeriodo } from '../../dominio/libro/libro-del-periodo.js';
import type { ResumenDelLibro } from '../../dominio/libro/resumen-del-libro.js';
import type { TipoDeLibro } from '../../dominio/libro/tipo-de-libro.js';
import type { RegimenDeIva } from '../../dominio/regimen-de-la-empresa.js';

/** Lecturas del libro del período; RLS limita todo a la empresa de la transacción. */
export interface ConsultasDelLibro {
  /** Los vigentes y los anulados por el emisor, ordenados por emisión, tipo, serie y número. `periodo` es `AAAA-MM-01`. */
  documentosDelPeriodo(periodo: string): Promise<DocumentoDelLibro[]>;
  /** Las del mes del impuesto distinto al de la factura, vistas desde `periodo`. */
  facturasDeOtroMes(periodo: string): Promise<FacturaDeOtroMes[]>;
  /** Lo vendido sin IVA del 1 de enero al mes inclusive (notas con signo; sin abonos, facturas especiales ni anulados). */
  ventasDelAnioHasta(periodo: string): Promise<number>;
  /** Retenciones de IVA con constancia aplicadas al mes, en centavos; no cuentan las de la factura especial. */
  retencionesDeIvaConConstancia(periodo: string): Promise<number>;
  /**
   * Las facturas del mes de clientes privados con retención de IVA esperada o informada y sin constancia: cuántas y
   * cuánto suman. Se cuentan por el mes del documento, que es donde se restarían.
   */
  constanciasPorPedir(periodo: string): Promise<{ documentos: number; montoCentavos: number }>;
}

/** El nombre y el NIT de la empresa que encabezan el libro (Empresas, por el mediador). */
export interface IdentidadDeLaEmpresa {
  datos(operador: Operador): Promise<{ nombre: string; nit: string | null }>;
}

/** Los límites anuales del pequeño contribuyente (`libro-de-ventas.pequeno_contribuyente.limites_anuales`). */
export interface LectorDeLimitesAnuales {
  porAnio(operador: Operador): Promise<Readonly<Record<string, number>>>;
}

/** Todo lo que lleva el PDF del libro; las hojas ya vienen repartidas por el dominio. */
export interface DatosDelPdfDelLibro {
  empresa: { nombre: string; nit: string | null };
  periodo: string;
  titulo: string;
  tipoDeLibro: TipoDeLibro;
  libro: LibroPaginado;
  resumen: ResumenDelLibro;
  /** El folio de la primera hoja; nulo en el borrador, que dice «BORRADOR — sin folio». */
  primerFolio: number | null;
  /** Libro auxiliar: el sello dice «AUXILIAR — sin folios» y nunca lleva folio. */
  auxiliar: boolean;
  /** Nota al pie del auxiliar; nula si no lleva. */
  nota: string | null;
  /** Las líneas informativas de facturas de otro mes, fuera de los totales. */
  deOtroMes: string[];
}

/** Dibuja el PDF del libro; la aplicación no sabe con qué librería. */
export interface GeneradorDePdfDelLibro {
  generar(datos: DatosDelPdfDelLibro): Promise<Buffer>;
}

export interface LibroArmado {
  libro: LibroDelPeriodo;
  deOtroMes: string[];
  /** `AAAA-MM-01`. */
  periodo: string;
  regimenIva: RegimenDeIva;
  titulo: string;
  empresa: { nombre: string; nit: string | null };
}
