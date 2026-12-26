import type { LaborDelDiaAnotada } from './mano-de-obra.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeReporte } from '../../dominio/unidad-de-reporte.js';
import type { CicloDelReporte, EmpresaDelReporte, FilaDeReporte, FiltroDeReporte } from '../dto/reporte.dto.js';

/** El período con lo que algunos reportes necesitan además: el % de cuotas o el umbral con que se estima o se señala. */
export interface FiltroConParametro extends FiltroDeReporte {
  /** El % de cuotas patronales (o del umbral del subproducto importante) con que se calcula o se señala. */
  porcentaje: string;
}

/** El período con la unidad de superficie en que se muestran costos y rendimientos. */
export interface FiltroConSuperficie extends FiltroDeReporte {
  unidad: UnidadDeReporte;
}

/** Lo que la rentabilidad necesita además: la tasa del IVA (%) con que se quita el IVA de las ventas del régimen general. */
export interface FiltroDeRentabilidad extends FiltroConSuperficie {
  tasaDeIva: string;
  /** Con el alcance total de bodegas, lo que viaja entre ellas cuenta como existencia. */
  incluyeTransito: boolean;
}

/** Lo vendido de los lotes que todavía no sale del inventario. */
export interface VentasPorDescargar {
  ventas: number;
  total: string;
}

/** Una siembra con mano de obra en variación de producción; en negativo, la anulada que sigue en su costo. */
export interface ManoDeObraFueraDelCiclo {
  ciclo: string;
  centavos: number;
}

/** Las lecturas de cada reporte de §13: filas planas, en la transacción del operador y con su seguridad (RLS). */
export interface ConsultasDeReportes {
  hojaPorRubro(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  produccionPorCiclo(filtro: FiltroConSuperficie): Promise<FilaDeReporte[]>;
  movimientoDeActivos(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  cultivosEnProceso(filtro: FiltroConSuperficie): Promise<FilaDeReporte[]>;
  /** El deterioro de los cierres vigentes del período, por ciclo y por a dónde fue (CU-CT-f). */
  deterioroPorDestino(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  ciclosAbiertosConCosechaVendida(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  lineasSinAsignar(filtro: FiltroDeReporte, ofrece: { libro: boolean; bancos: boolean }): Promise<FilaDeReporte[]>;
  bolsasDeLasLocalidades(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  conciliacionDeInsumos(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  otrasSalidasDeInsumos(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  jornales(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  jornalesSinIgss(filtro: FiltroConParametro): Promise<FilaDeReporte[]>;
  perdidas(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  rentabilidad(filtro: FiltroDeRentabilidad): Promise<FilaDeReporte[]>;
  rentabilidadPorParcela(filtro: FiltroDeRentabilidad): Promise<FilaDeReporte[]>;
  /** De las siembras que salen en la rentabilidad, las que tienen mano de obra en variación. */
  manoDeObraEnVariacion(filtro: FiltroDeRentabilidad): Promise<ManoDeObraFueraDelCiclo[]>;
  /** El ciclo por el que se filtra, si el operador lo ve. */
  cicloDelReporte(cicloId: string): Promise<CicloDelReporte | null>;
  /** Las labores anotadas en «El día de la cuadrilla» de las siembras vivas del período, hasta su fin. */
  laboresDelDia(filtro: FiltroDeReporte): Promise<LaborDelDiaAnotada[]>;
  /** Si algún lote cosechado tiene una salida por venta, de cualquier fecha y sin importar la caja (solo las bodegas). */
  hayVentasDeLotes(): Promise<boolean>;
  rendimientos(filtro: FiltroConSuperficie): Promise<FilaDeReporte[]>;
  rendimientosPorParcela(filtro: FiltroConSuperficie): Promise<FilaDeReporte[]>;
  registroDeAplicaciones(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  cosechasEnCarencia(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  balanceDeProduccion(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  salidasSinDocumento(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  ventasDeControlSinRegularizar(filtro: FiltroDeReporte): Promise<FilaDeReporte[]>;
  ventasPorDescargar(filtro: FiltroDeReporte): Promise<VentasPorDescargar>;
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
  /** `cultivos.reportes.avisar_produccion_tras_perdida`. */
  avisarProduccionTrasPerdida(operador: Operador): Promise<boolean>;
  /** La tasa del IVA en porcentaje (`"12"`): la de ley que usan Libro de compras y Ventas, no una de Cultivos. */
  tasaDeIva(operador: Operador): Promise<string>;
  /** Falso con `cultivos.cosechas.pedir_parcela` = `no_pedir`: explica por qué hay cosecha sin parcela. */
  pideLaParcela(operador: Operador): Promise<boolean>;
  /** La unidad de superficie de la empresa (`parcelas.unidades.unidad_para_mostrar`) con sus factores de conversión. */
  unidadDeSuperficie(operador: Operador): Promise<UnidadDeReporte>;
}
