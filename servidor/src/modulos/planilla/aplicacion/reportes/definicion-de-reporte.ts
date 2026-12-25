import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  CeldaDeReporte,
  ColumnaDeReporte,
  FilaDeReporte,
  FiltroDeReporte,
  SeccionDeReporte,
  TipoDeColumna,
} from '../dto/reporte.dto.js';
import type { LectorDeCifras } from '../lector-de-cifras.js';
import type { ConsultasDeReportesDeCuadrillas } from '../puertos/puertos-de-reportes-de-cuadrillas.js';
import type { ConsultasDeReportesDelDia } from '../puertos/puertos-de-reportes-del-dia.js';
import type {
  ConsultasDeReportes,
  LectorDePoliticaDeAnticipos,
  LectorDePoliticaDeContingencia,
  PoliticaDelMesDelIsr,
} from '../puertos/puertos-de-reportes.js';

/** Lo que un reporte necesita para leer sus filas. */
export interface FuentesDeReporte {
  consultas: ConsultasDeReportes;
  cuadrillas: ConsultasDeReportesDeCuadrillas;
  dias: ConsultasDeReportesDelDia;
  politicaDelIsr: PoliticaDelMesDelIsr;
  politicaDeContingencia: LectorDePoliticaDeContingencia;
  politicaDeAnticipos: LectorDePoliticaDeAnticipos;
  cifras: Pick<LectorDeCifras, 'parametro'>;
}

/** El período con lo que el usuario puede ver además de montos: los pagos y los retiros de efectivo. */
export interface FiltroDeLectura extends FiltroDeReporte {
  verPagos: boolean;
  /** `planilla.embargos.ver`: sin él, los embargos no salen ni se suman. */
  verEmbargos: boolean;
  /** La cuenta lleva Bancos: sin él no se habla de retiros salvo que queden guardados. */
  conBancos: boolean;
}

/** Lo que un reporte lee cuando además de filas decide qué columnas no se muestran o qué notas lleva esta vez. */
export interface LecturaDeReporte {
  filas: FilaDeReporte[];
  /** Columnas que este usuario no debe ver (por ejemplo, lo que solo se sabe de la empresa entera). */
  sinColumnas?: string[];
  /** Notas que se suman a las del reporte. */
  notas?: string[];
  /** Secciones aparte, que no se suman a los totales del reporte. */
  secciones?: SeccionDeReporte[];
}

/** Las filas que lee un reporte, con lo que decide aparte. */
export const comoLectura = (lectura: FilaDeReporte[] | LecturaDeReporte): LecturaDeReporte =>
  Array.isArray(lectura) ? { filas: lectura } : lectura;

/** Un reporte de §13: sus columnas y cómo se leen sus filas. Las claves de las filas son las de las columnas. */
export interface DefinicionDeReporte {
  clave: string;
  titulo: string;
  /** Cuando es verdadero, todo el reporte es dinero o lleva salarios: sin ver montos no se entrega. */
  conMontos: boolean;
  columnas: ColumnaDeReporte[];
  /** Las columnas de dinero que se suman en la fila de totales. */
  sumar: string[];
  /** Las columnas que no son dinero (días, horas) y también se totalizan, sin recortar decimales. */
  sumarCantidades?: string[];
  notas: string[];
  /**
   * Un permiso más que exige exportar este reporte (ver una lista no da derecho a llevársela entera): el del libro de salarios
   * y el del IGSS, que entregan DPI, NIT y afiliación. Cada exportación queda en la auditoría.
   */
  permisoParaExportar?: string;
  leer(
    fuentes: FuentesDeReporte,
    operador: Operador,
    filtro: FiltroDeLectura,
  ): Promise<FilaDeReporte[] | LecturaDeReporte>;
}

/** Suma en centavos enteros (nunca decimales) las columnas de dinero que se totalizan; `null` si no hay ninguna. */
export function totalesDe(filas: FilaDeReporte[], claves: string[]): FilaDeReporte | null {
  if (claves.length === 0) return null;
  const sumas = claves.map((clave): [string, CeldaDeReporte] => [
    clave,
    deCentavos(filas.reduce((suma, fila) => suma + aCentavos(String(fila[clave] ?? '0')), 0)),
  ]);
  return Object.fromEntries(sumas);
}

/** Suma días u horas en diezmilésimos: admiten hasta cuatro decimales. */
export function totalesDeCantidades(filas: FilaDeReporte[], claves: string[]): FilaDeReporte {
  const sumar = (clave: string) =>
    filas.reduce((suma, fila) => suma + Math.round(Number(fila[clave] ?? 0) * 10_000), 0);
  return Object.fromEntries(claves.map((clave) => [clave, String(sumar(clave) / 10_000)]));
}

/** Atajo para declarar una columna. */
export const columna = (clave: string, titulo: string, tipo: TipoDeColumna = 'texto'): ColumnaDeReporte => ({
  clave,
  titulo,
  tipo,
});

/** Fija para quien no ve embargos, haya o no registros: decir cuándo aplica revelaría que existen (§37.23, 12). */
export const notasDeReserva = (verEmbargos: boolean): string[] =>
  verEmbargos ? [] : ['Este reporte no incluye descuentos reservados; el total puede ser parcial.'];

/** La nota que todos los reportes llevan: se ve lo que el acceso del usuario permite ver. */
export const NOTA_DE_ALCANCE =
  'Muestra solo lo de las localidades y los grupos de pago a los que usted tiene acceso, y planillas aprobadas o pagadas.';
