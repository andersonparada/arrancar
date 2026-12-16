import type { TenenciaDeEstablecimiento } from '../../dominio/establecimiento.js';
import type { PesajeParaGanancia } from '../../dominio/ganancia-de-peso.js';
import type { TramoDeGanadoAjeno } from '../../dominio/ganado-ajeno.js';
import type { HembraParaIndicadores } from '../../dominio/indicadores-del-hato.js';

export interface FiltroDePesajesParaGanancia {
  desde: string;
  hasta: string;
  loteId?: string;
  categoria?: string;
  /** Cuántos pesajes lee, como máximo. */
  limite: number;
}

/** Lo que los reportes de Ganadería leen y que no tiene ya su propia consulta. */
export interface ConsultasDeReportes {
  /** Si el operador no ve todas las fincas (el encabezado dice «Solo las fincas asignadas»). */
  alcanceLimitado(): Promise<boolean>;
  /** Cómo tiene la empresa cada finca con datos de establecimiento (propia, arrendada o ajena). */
  tenenciasDeLasFincas(): Promise<Map<string, TenenciaDeEstablecimiento>>;
  /** Los tramos del ganado de otros de **todas** las fincas; quien la usa deja las que el operador ve. */
  ganadoAjeno(desde: string, hasta: string): Promise<TramoDeGanadoAjeno[]>;
  /** Los pesajes de los animales que el operador ve en el período, del más antiguo al más reciente, hasta `limite`. */
  pesajesDelPeriodo(filtro: FiltroDePesajesParaGanancia): Promise<PesajeParaGanancia[]>;
  /**
   * Las hembras de **todas** las fincas que estuvieron en el hato en algún día del período (también las que se vendieron o
   * murieron después), con las fincas donde estuvieron y su historia reproductiva hasta `hasta`. Quien la usa deja las fincas
   * que el operador ve.
   */
  hembrasParaIndicadores(periodo: { desde: string; hasta: string }): Promise<HembraParaIndicadores[]>;
}
