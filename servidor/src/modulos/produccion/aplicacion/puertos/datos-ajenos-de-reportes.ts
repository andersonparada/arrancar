import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  GastoDeProduccionDelMes,
  VentasDeUnArticulo,
} from '../../../core/contratos/produccion-reportes.contratos.js';
import type { PeriodoDeReporte } from './consultas-de-reportes.js';

/** Lo que los reportes piden a otros módulos; nulo si el módulo no está. */
export interface DatosAjenosDeReportes {
  ventas(operador: Operador, periodo: PeriodoDeReporte, articuloIds: string[]): Promise<VentasDeUnArticulo[] | null>;
  gastoDelMes(operador: Operador, mes: { anio: number; mes: number }): Promise<GastoDeProduccionDelMes | null>;
  /** La opción de Contabilidad sobre lo ya salido; nulo sin Contabilidad. */
  ajusteDeLoSalido(operador: Operador): Promise<'segun_destino' | 'costo_de_ventas' | null>;
  empresa(operador: Operador): Promise<{ nombre: string; nit: string | null }>;
}
