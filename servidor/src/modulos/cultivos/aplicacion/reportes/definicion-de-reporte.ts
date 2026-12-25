import type { ManoDeObraPorSumar } from '../puertos/mano-de-obra.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ColumnaDeReporte, FiltroDeReporte, TipoDeColumna, VistaDeReporte } from '../dto/reporte.dto.js';
import type { ConsultasDeReportes, ParametrosDeReportes } from '../puertos/reportes.js';
import type { LecturaDeReporte } from './lectura-de-reporte.js';

/** Lo que un reporte necesita para leer sus filas. */
export interface FuentesDeReporte {
  consultas: ConsultasDeReportes;
  parametros: ParametrosDeReportes;
  manoDeObra: ManoDeObraPorSumar;
}

/** Quién pide el reporte, de qué período y qué ve. */
export interface PedidoDeLectura {
  operador: Operador;
  filtro: FiltroDeReporte;
  vista: VistaDeReporte;
}

/** De qué módulo ajeno lee un reporte con la seguridad del usuario: si no la ve entera, el reporte lo avisa. */
export type AlcanceAjeno = 'bodegas' | 'cajas';

/** Un reporte de §13: sus columnas y cómo se leen sus filas. Las claves de las filas son las de las columnas. */
export interface DefinicionDeReporte {
  clave: string;
  titulo: string;
  /** Cuando es verdadero, todo el reporte es dinero: sin `cultivos.costos.ver` no se entrega. */
  conMontos: boolean;
  columnas: ColumnaDeReporte[];
  /** Las columnas de dinero que se suman en la fila de totales. */
  sumar: string[];
  notas: string[];
  alcances?: AlcanceAjeno[];
  /** Se puede pedir de un solo ciclo; en los demás reportes el filtro se ignora. */
  admiteCiclo?: boolean;
  leer(fuentes: FuentesDeReporte, pedido: PedidoDeLectura): Promise<LecturaDeReporte>;
}

/** Atajo para declarar una columna. */
export const columna = (clave: string, titulo: string, tipo: TipoDeColumna = 'texto'): ColumnaDeReporte => ({
  clave,
  titulo,
  tipo,
});

/** La nota que todos los reportes llevan: se ve lo que el acceso del usuario permite ver. */
export const NOTA_DE_ALCANCE = 'Muestra solo lo de las localidades a las que usted tiene acceso.';
