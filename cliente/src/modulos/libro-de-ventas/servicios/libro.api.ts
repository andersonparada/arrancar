import { clienteHttp, type ArchivoDescargado, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type TipoDeLibro = 'general' | 'de_ingresos' | 'primario_pecuario';

/** Las columnas de dinero de una fila: texto con dos decimales y con signo. */
export const COLUMNAS_DE_DINERO = [
  'bienes',
  'servicios',
  'exentoYNoAfecto',
  'exportacion',
  'ivaDebito',
  'ventasLocales',
  'ingresos',
  'facturaEspecial',
  'notasDeAbono',
  'total',
] as const;
export type ColumnaDeDinero = (typeof COLUMNAS_DE_DINERO)[number];
export type MontosDelLibro = Record<ColumnaDeDinero, string>;

export interface FilaDelLibro extends MontosDelLibro {
  documentoId: string;
  numeroDeFila: number;
  fecha: string;
  tipoDte: string | null;
  serie: string | null;
  numero: string;
  nit: string | null;
  /** En un documento anulado por el emisor trae el texto de la causa en lugar del cliente. */
  nombre: string;
  anulado: boolean;
  /** Notas de abono: van al final, fuera de los totales. */
  esAnexo: boolean;
  documentoQueModifica: string | null;
}

/** Una columna tal como la define el servidor según el régimen del mes. */
export interface ColumnaDelServidor {
  titulo: string;
  campo: string;
  esTexto: boolean;
}

export interface ResumenDelLibro {
  totales: MontosDelLibro;
  porTipoDte: Array<{ tipoDte: string | null; cantidad: number; total: string }>;
  debitoFiscalDelPeriodo: string;
  cantidadDeOperaciones: number;
  montoDeOperaciones: string;
  anulados: number;
}

export interface LibroDelPeriodo {
  /** `AAAA-MM`. */
  periodo: string;
  regimenIva: string;
  tipoDeLibro: TipoDeLibro;
  titulo: string;
  /** Auxiliar sin folios (primario y pecuario, pequeño contribuyente): solo se baja el PDF, no se emite. */
  auxiliar: boolean;
  /** La nota que el PDF auxiliar lleva al pie; nula si no lleva. */
  nota: string | null;
  empresa: { nombre: string; nit: string | null };
  columnas: ColumnaDelServidor[];
  filas: FilaDelLibro[];
  resumen: ResumenDelLibro;
  avisos: string[];
  /** Facturas cuyo IVA es de otro mes: fuera de los totales. */
  deOtroMes?: string[];
}

/** Una emisión del libro con folios; `sustituida` si hay otra posterior del mismo período. */
export interface EmisionDelLibro {
  id: string;
  /** Primer día del mes (`AAAA-MM-01`). */
  periodo: string;
  tipoDeLibro: TipoDeLibro;
  folioDesde: number;
  folioHasta: number;
  paginas: number;
  motivo: string | null;
  creadoEn: string;
  sustituida: boolean;
}

export interface EmisionesDelLibro {
  ultimoFolio: number;
  emisiones: EmisionDelLibro[];
}

const RUTA = '/libro-de-ventas/libro';

/** El libro de ventas de un período (`AAAA-MM`), sus emisiones con folios y su Excel. */
export class ApiLibro {
  constructor(private readonly http: ClienteHttp) {}

  obtener(periodo: string) {
    return this.http.obtener<LibroDelPeriodo>(`${RUTA}/${periodo}`);
  }

  exportar(periodo: string): Promise<ArchivoDescargado> {
    return this.http.descargar(`${RUTA}/${periodo}/exportar`);
  }

  /** El PDF sin folios: no gasta nada (en un libro auxiliar es el único PDF, y se baja como auxiliar). */
  borrador(periodo: string): Promise<ArchivoDescargado> {
    return this.http.descargar(`${RUTA}/${periodo}/pdf`);
  }

  emisiones(periodo: string) {
    return this.http.obtener<EmisionesDelLibro>(`${RUTA}/emisiones`, { periodo });
  }

  /** Emite el PDF con folios y gasta las hojas; el motivo es obligatorio si el período ya se emitió. */
  emitir(periodo: string, motivo: string | null) {
    return this.http.crear<EmisionDelLibro>(`${RUTA}/${periodo}/emitir`, { motivo: motivo || undefined });
  }

  copia(emisionId: string): Promise<ArchivoDescargado> {
    return this.http.descargar(`${RUTA}/emisiones/${emisionId}/pdf`);
  }

  corregirFolio(ultimoFolio: number, motivo: string) {
    return this.http.reemplazar<{ ultimoFolio: number }>(`${RUTA}/foliacion`, { ultimoFolio, motivo });
  }
}

export const apiLibro = new ApiLibro(clienteHttp);
