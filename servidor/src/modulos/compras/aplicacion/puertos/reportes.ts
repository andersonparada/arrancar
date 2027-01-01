import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ClaseDeDiferencia } from '../../dominio/cotejo.js';
import type { LineaDeReporte } from '../../dominio/reportes/linea-de-reporte.js';
import type { DiferenciaAceptada } from '../../dominio/reportes/diferencias.js';
import type { DocumentoSinOrden } from '../../dominio/reportes/sin-orden.js';
import type { ReporteDeCompras } from '../dto/reporte.dto.js';

export interface FiltroDeLineas {
  /** Las cerradas además de las vigentes. */
  conCerradas: boolean;
  /** Por la fecha de la orden; nulo sin límite. */
  desde: string | null;
  hasta: string | null;
}

export interface LineasLeidas {
  lineas: LineaDeReporte[];
  /** Había más órdenes que las que se leen. */
  recortado: boolean;
}

export interface RangoDeFechas {
  desde: string;
  hasta: string;
}

/** Lo que leen los reportes, con la seguridad por empresa y localidad de quien pregunta. */
export interface ConsultasDeReportes {
  /** Las líneas de las órdenes enviadas, con lo recibido y lo facturado de cada una. */
  lineas(filtro: FiltroDeLineas): Promise<LineasLeidas>;
  diferencias(rango: RangoDeFechas): Promise<DiferenciaAceptada<ClaseDeDiferencia>[]>;
  /** Facturas, recibos y facturas especiales del libro a los que algo no se les ligó a ninguna orden. */
  sinOrden(rango: RangoDeFechas): Promise<{ documentos: DocumentoSinOrden[]; recortado: boolean }>;
}

export interface EscritorDeReporteDeCompras {
  escribir(reporte: ReporteDeCompras, empresa: { nombre: string; nit: string | null }): Promise<Buffer>;
}

export interface IdentidadDeLaEmpresa {
  datos(operador: Operador): Promise<{ nombre: string; nit: string | null }>;
}
