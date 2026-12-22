import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { EmpresaDelReporte, FilaDeReporte, FiltroDeReporte } from '../dto/reporte.dto.js';

/** El período con lo que algunos reportes necesitan además: el % de cuotas o el umbral con que se estima o se señala. */
export interface FiltroConParametro extends FiltroDeReporte {
  /** El % de cuotas patronales (o del umbral del subproducto importante) con que se calcula o se señala. */
  porcentaje: string;
}

/** Las lecturas de cada reporte de §13: filas planas, en la transacción del operador y con su seguridad (RLS). */
export interface ConsultasDeReportes {
  hojaPorRubro(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  produccionPorCiclo(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  movimientoDeActivos(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  cultivosEnProceso(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  lineasSinAsignar(filtro: FiltroDeReporte, ofrece: { libro: boolean; bancos: boolean }): Promise<FilaDeReporte[]>;
  bolsasDeLasLocalidades(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  conciliacionDeInsumos(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  jornales(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  jornalesSinIgss(filtro: FiltroConParametro): Promise<FilaDeReporte[]>;
  perdidas(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  rentabilidad(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  rendimientos(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  registroDeAplicaciones(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  cosechasEnCarencia(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  balanceDeProduccion(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  salidasSinDocumento(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  ventasDeControlSinRegularizar(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  recibidoTrasElCierre(filtro: FiltroConParametro): Promise<FilaDeReporte[]>;
}

/** El nombre y el NIT de la empresa que encabezan el reporte. */
export interface IdentidadDeLaEmpresa {
  datos(operador: Operador): Promise<EmpresaDelReporte>;
}

/** Lo que los reportes leen de la configuración de la empresa. */
export interface ParametrosDeReportes {
  /** El % de cuotas patronales con que se estima lo omitido: el factor de la empresa o, si es 0, el de referencia. */
  cuotaParaEstimar(operador: Operador): Promise<string>;
  /** El % del valor cosechado desde el cual un subproducto recibido tras el cierre deja de ser de poca importancia. */
  umbralDeSubproducto(operador: Operador): Promise<string>;
}
