import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ColumnaDeReporte, FilaDeReporte, FiltroDeReporte, TipoDeColumna } from '../dto/reporte.dto.js';
import type { LectorDeCifras } from '../lector-de-cifras.js';
import type {
  ConsultasDeReportes,
  LectorDePoliticaDeContingencia,
  PoliticaDelMesDelIsr,
} from '../puertos/puertos-de-reportes.js';

/** Lo que un reporte necesita para leer sus filas. */
export interface FuentesDeReporte {
  consultas: ConsultasDeReportes;
  politicaDelIsr: PoliticaDelMesDelIsr;
  politicaDeContingencia: LectorDePoliticaDeContingencia;
  cifras: Pick<LectorDeCifras, 'parametro'>;
}

/** Lo que un reporte lee cuando además de filas decide qué columnas no se muestran o qué notas lleva esta vez. */
export interface LecturaDeReporte {
  filas: FilaDeReporte[];
  /** Columnas que este usuario no debe ver (por ejemplo, lo que solo se sabe de la empresa entera). */
  sinColumnas?: string[];
  /** Notas que se suman a las del reporte. */
  notas?: string[];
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
  notas: string[];
  leer(
    fuentes: FuentesDeReporte,
    operador: Operador,
    filtro: FiltroDeReporte,
  ): Promise<FilaDeReporte[] | LecturaDeReporte>;
}

/** Atajo para declarar una columna. */
export const columna = (clave: string, titulo: string, tipo: TipoDeColumna = 'texto'): ColumnaDeReporte => ({
  clave,
  titulo,
  tipo,
});

/** La nota que todos los reportes llevan: se ve lo que el acceso del usuario permite ver. */
export const NOTA_DE_ALCANCE =
  'Muestra solo lo de las localidades y los grupos de pago a los que usted tiene acceso, y planillas aprobadas o pagadas.';
