import type { DesgloseDelCierre } from '../../../core/contratos/cultivos-cierres.contratos.js';
import type { PoliticaDelCostoEnEvento } from '../../../core/contratos/inventarios-costos.contratos.js';
import type { RepartoDeAjusteDeCosto } from '../../../core/contratos/inventarios-produccion.contratos.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { RenglonDeCierre } from '../../dominio/liquidacion-del-cierre.js';
import type { CierreDeCicloDto, MetodoDelCierre } from '../dto/cierre.dto.js';

/** Lo que el auxiliar del ciclo suma a hoy, en centavos. */
export interface TotalesDelCiclo {
  /** La suma de los cargos (§3.5), sin restar pérdidas. */
  costoRealCentavos: number;
  /** Lo que las cosechas vigentes sacaron del ciclo. */
  costoProvisionalCentavos: number;
  perdidasCentavos: number;
  /** Todo lo que queda en el ciclo: sin liquidar, es la diferencia del cierre. */
  saldoCentavos: number;
  /** Lo que el paso a producción de una plantación sacó del ciclo de formación. */
  trasladoAActivoCentavos: number;
}

/** Un renglón de cosecha del ciclo con la fecha de su cosecha. */
export interface RenglonDeCosechaParaCerrar extends RenglonDeCierre {
  fecha: string;
}

/** Algo que el ciclo tiene vigente con fecha posterior a una fecha dada. */
export interface MovimientoDelCiclo {
  tipo: 'labor' | 'aplicacion' | 'asignacion' | 'cargo' | 'cosecha' | 'traslado' | 'saldo_inicial';
  id: string;
  fecha: string;
}

/** Lo que el cierre pregunta del ciclo (sin el alcance de bodegas de quien cierra). */
export interface ConsultasParaCerrar {
  totales(cicloId: string): Promise<TotalesDelCiclo>;
  /** Los renglones de las cosechas vigentes a costo, en orden de fecha. */
  renglones(cicloId: string): Promise<RenglonDeCosechaParaCerrar[]>;
  /** La fecha de la última pérdida vigente y si las pérdidas vigentes cubren el 100 % del área sembrada del ciclo. */
  perdidas(cicloId: string): Promise<{ ultimaFecha: string | null; hayPerdidaTotal: boolean }>;
  /** La fecha del último costo o cosecha vigente del ciclo (labores, aplicaciones y todo cargo del auxiliar); nula si no hay. */
  ultimoMovimiento(cicloId: string): Promise<string | null>;
  /** Lo que la fila de liquidación del cierre movió en el auxiliar (con signo); cero si no hubo fila. */
  montoLiquidado(cierreId: string): Promise<number>;
  /** Cuántas campañas tiene la plantación: las no anuladas, o solo las abiertas (planificadas o en curso). */
  campanasDeLaPlantacion(plantacionId: string, soloAbiertas: boolean): Promise<number>;
  /** Los meses de formación que el catálogo da al cultivo; nulo si no los tiene. */
  mesesDeFormacionDelCultivo(cultivoId: string): Promise<number | null>;
  /** Cuántas cosechas vigentes del ciclo se recibieron tras el cierre (marca `recibida_tras_cierre`). */
  cosechasRecibidasTrasElCierre(cicloId: string): Promise<number>;
  /** Si el cultivo tiene subproductos entre sus productos. */
  cultivoConSubproductos(cultivoId: string): Promise<boolean>;
  /** Las labores y aplicaciones (con o sin costo), cargos, asignaciones, repartos, rentas en especie, traslados entre ciclos, saldo inicial y cosechas vigentes del ciclo con fecha del hecho posterior a `fecha`. */
  movimientosDespuesDe(cicloId: string, fecha: string): Promise<MovimientoDelCiclo[]>;
  /** Los precios de referencia vigentes del catálogo de productos del cultivo (los que tienen precio). */
  /** El nombre de la unidad base de cada artículo, por su id; los precios del cierre son «por unidad». */
  unidadesDeArticulos(articuloIds: readonly string[]): Promise<Record<string, string>>;
  preciosDelCatalogo(cultivoId: string): Promise<Array<{ articuloId: string; precioDeReferencia: string }>>;
}

/** Un precio de referencia con que el cierre repartió un artículo al que los cortes no copiaron precio. */
export interface PrecioDeReferenciaDelCierre {
  articuloId: string;
  origen: 'anotado' | 'catalogo';
  /** Quetzales por unidad base, seis decimales. */
  precio: string;
}

/** Un devengo de ajuste de renta tal como se guarda con el cierre. */
export interface AjusteDeRentaNuevo {
  id: string;
  contratoId: string;
  articuloId: string;
  rubroId: string;
  /** Con signo. */
  cantidad: string;
  cantidadPropuesta: string;
  valorUnitario: string;
  /** Con signo. */
  montoCentavos: number;
  motivo: string | null;
  /** El porcentaje del contrato al cerrar; queda congelado en el cierre. */
  porcentaje: string | null;
}

/** Un cierre tal como se guarda. */
export interface CierreNuevo {
  id: string;
  empresaId: string;
  cicloId: string;
  localidadId: string;
  fecha: string;
  totales: { costoRealCentavos: number; costoProvisionalCentavos: number; perdidasCentavos: number };
  diferenciaCentavos: number;
  ajustadoCentavos: number;
  deterioroCentavos: number;
  absorbidoCentavos: number;
  aResultadosCentavos: number;
  documentoAdicionalId: string | null;
  documentoDeRebajaId: string | null;
  preciosDeReferencia: PrecioDeReferenciaDelCierre[];
  metodo: MetodoDelCierre;
  ajustesDeRenta: AjusteDeRentaNuevo[];
  /** A qué corresponde cada centavo: se anuncia al cerrar y al reabrir; las salidas con deterioro se guardan aparte. */
  desglose: DesgloseDelCierre;
}

/** El cierre vigente de un ciclo, con lo que hace falta para reabrirlo. */
export interface CierreVigente {
  id: string;
  fecha: string;
  documentoAdicionalId: string | null;
  documentoDeRebajaId: string | null;
  /** Nulo en los cierres anteriores al desglose. */
  desglose: DesgloseDelCierre | null;
}

export interface RepositorioDeCierres {
  /** Guarda el cierre con los ajustes de renta que llevó. */
  agregar(cierre: CierreNuevo): Promise<void>;
  /** Los ajustes de renta de un cierre. */
  ajustesDe(cierreId: string): Promise<AjusteDeRentaNuevo[]>;
  /** El cierre vigente del ciclo, si lo tiene. */
  vigenteDe(cicloId: string): Promise<CierreVigente | null>;
  marcarRevertido(entrada: { cierreId: string; fecha: string; motivo: string }): Promise<void>;
}

export interface ConsultasDeCierres {
  /** El cierre vigente del ciclo o el último revertido; nulo si nunca se cerró. */
  deCiclo(cicloId: string): Promise<CierreDeCicloDto | null>;
  obtener(cierreId: string): Promise<CierreDeCicloDto>;
}

/** Los dos ajustes que se piden a Inventarios, uno por signo. */
export interface AjustePedido {
  cierreId: string;
  fecha: string;
  /** Los documentos `entrada_de_produccion` y los de origen (las cosechas) que los produjeron. */
  documentosDeEntrada: string[];
  cosechas: string[];
  /** Lo que toca a cada movimiento de entrada, con el signo del ajuste; nunca vacío. */
  partes: Array<{ movimientoDeEntradaId: string; montoCentavos: number }>;
}

export interface AjusteHecho extends PoliticaDelCostoEnEvento {
  documentoId: string;
  absorbidoCentavos: number;
  aResultadosCentavos: number;
  /** Por entrada y por salida, a dónde fue. */
  repartos: RepartoDeAjusteDeCosto[];
}

/** El deterioro por entrada que se quiere saber a qué salidas tocó. */
export type PedidoDeDesglose = Pick<AjustePedido, 'fecha' | 'documentosDeEntrada' | 'cosechas' | 'partes'>;

/** Las órdenes que el cierre le pide a Inventarios, que atiende por el mediador. */
export interface InventarioParaCerrar {
  /** El monto es la suma de las partes: positivo crea un costo adicional y negativo, una rebaja de costo. */
  ajustar(operador: Operador, pedido: AjustePedido): Promise<AjusteHecho>;
  /** Qué parte toca a lo que sigue en bodega y a cada salida, sin registrar nada. */
  desglosar(operador: Operador, pedido: PedidoDeDesglose): Promise<RepartoDeAjusteDeCosto[]>;
  anular(
    operador: Operador,
    entrada: { cierreId: string; clase: 'costo_adicional' | 'rebaja_de_costo'; motivo: string },
  ): Promise<void>;
}

export interface ConfiguracionDeCierre {
  /** Los tres valores de `cultivos.cosechas.*` vigentes, para fijarlos en el cierre (hasta que el ciclo los copie, CU-7f). */
  metodoVigente(operador: { cuentaId: string; empresaId: string }): Promise<Omit<MetodoDelCierre, 'origen'>>;
  /** `cultivos.cierre.avisar_subproducto_pendiente`. */
  avisarSubproductoPendiente(operador: { cuentaId: string; empresaId: string }): Promise<boolean>;
  /** `cultivos.cierre.fecha_sugerida`: la fecha que la pantalla propone para cerrar. */
  fechaSugerida(operador: { cuentaId: string; empresaId: string }): Promise<'ultimo_movimiento' | 'hoy'>;
  /** `cultivos.cierre.reabrir_con_parcela_ocupada`: cómo se reabre un ciclo anual cuya parcela ya tiene otro ocupante. */
  reabrirConParcelaOcupada(operador: {
    cuentaId: string;
    empresaId: string;
  }): Promise<'por_fechas_reales' | 'rechazar'>;
}
