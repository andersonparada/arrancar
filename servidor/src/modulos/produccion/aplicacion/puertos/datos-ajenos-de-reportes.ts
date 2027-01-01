import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type {
  GastoDeProduccionDelMes,
  VentasDeUnArticulo,
} from '../../../core/contratos/produccion-reportes.contratos.js';
import type { PeriodoDeReporte } from './consultas-de-reportes.js';

/** Algo por medir; sin `unidadId`, ya está en la unidad de la bodega. */
export interface RenglonDeReporte {
  articuloId: string;
  unidadId: string | null;
  cantidad: string;
}

/** Lo que los reportes piden a otros módulos; nulo si el módulo no está. */
export interface DatosAjenosDeReportes {
  /** Cada renglón en la unidad de la bodega y en libras (nulo si no se pesa), en el mismo orden. */
  medir(
    operador: Operador,
    renglones: RenglonDeReporte[],
  ): Promise<{ cantidadBase: string; masaEnLibras: string | null }[]>;
  ventas(operador: Operador, periodo: PeriodoDeReporte, articuloIds: string[]): Promise<VentasDeUnArticulo[] | null>;
  gastoDelMes(operador: Operador, mes: { anio: number; mes: number }): Promise<GastoDeProduccionDelMes | null>;
  /** La opción de Contabilidad sobre lo ya salido; nulo sin Contabilidad. */
  ajusteDeLoSalido(operador: Operador): Promise<'segun_destino' | 'costo_de_ventas' | null>;
  empresa(operador: Operador): Promise<{ nombre: string; nit: string | null }>;
}
