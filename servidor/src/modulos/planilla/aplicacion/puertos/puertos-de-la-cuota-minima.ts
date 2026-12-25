import type {
  AjusteDePersona,
  BaseMinimaPorPeriodo,
  DatosDelMesParaLaCuotaMinima,
} from '../../dominio/declaraciones/datos-de-la-cuota-minima.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';

/** Lo que las planillas de la empresa entera dicen de un mes, para estimar la cuota mínima. */
export interface ConsultasDeLaCuotaMinima {
  /** `planilla.cuota_minima_del_mes`: sin limitar por alcance. */
  delMes(mes: string): Promise<DatosDelMesParaLaCuotaMinima>;
}

/** El detalle por persona, congelado al preparar la declaración. */
export interface RepositorioDeAjustesMinimos {
  agregar(declaracionId: string, personas: readonly AjusteDePersona[]): Promise<void>;
  deLaDeclaracion(declaracionId: string): Promise<AjusteDePersona[]>;
}

/** Lo que el estimado lee de la configuración. */
export interface PoliticasDeLaCuotaMinima {
  /** `planilla.igss.base_minima_por_periodo`. */
  baseMinimaPorPeriodo(operador: Operador): Promise<BaseMinimaPorPeriodo>;
  /** `planilla.igss.tolerancia_de_redondeo`, en centavos. */
  toleranciaDeRedondeo(operador: Operador): Promise<number>;
}
