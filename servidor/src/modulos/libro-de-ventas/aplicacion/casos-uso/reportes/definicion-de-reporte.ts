import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { HojaSimple } from '../../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import type {
  ConsultasDeReportesDeRetenciones,
  ConsultasDeReportesDeVentas,
} from '../../puertos/puertos-de-reportes.js';
import type { LectorDeLimitesAnuales } from '../../puertos/puertos-del-libro.js';

/** Lo que se le pide a un reporte; cada uno toma solo los parámetros que usa. */
export interface SolicitudDeReporte {
  /** `AAAA-MM`. */
  desde?: string;
  /** `AAAA-MM`. */
  hasta?: string;
  /** `AAAA-MM-DD`; por omisión, hoy. */
  corte?: string;
  /** `AAAA`; por omisión, el de hoy. */
  anio?: string;
}

/** Con qué se arma un reporte. */
export interface ContextoDeReporte {
  operador: Operador;
  ventas: ConsultasDeReportesDeVentas;
  retenciones: ConsultasDeReportesDeRetenciones;
  limites: LectorDeLimitesAnuales;
}

/**
 * Un reporte de ventas: qué parámetros pide, cómo se arma, cómo se responde y cómo se escribe en Excel. Los casos de
 * uso `ConsultarReporte` y `ExportarReporte` sirven a todos con esta misma forma (patrón Estrategia).
 */
export interface DefinicionDeReporte<Parametros, Armado, Dto> {
  /** La ruta (`debito-fiscal`) y la base del nombre del archivo. */
  clave: string;
  /** Valida lo pedido; `hoy` completa lo que no se pidió. @throws ParametroDeReporteInvalido */
  parametros(solicitud: SolicitudDeReporte, hoy: string): Parametros;
  /** Lo que distingue el archivo del mismo reporte con otros parámetros (`2026-01-a-2026-03`). */
  sufijoDelArchivo(parametros: Parametros): string;
  armar(contexto: ContextoDeReporte, parametros: Parametros): Promise<Armado>;
  dto(armado: Armado): Dto;
  hoja(armado: Armado): HojaSimple;
}
