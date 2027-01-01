import type { OrdenParaMedir } from './orden-para-medir.js';
import type { AsuetoDePlanilla } from '../asuetos-de-planilla.js';
import type { EscalonDeSuspension } from '../cifras.js';
import type { ClaseDeNovedad, MotivoDeAusencia } from '../datos-de-novedad.js';
import type { BaseDePorcentaje, FormaDeCalculo } from '../datos-de-concepto.js';
import type { Jornada, Periodicidad, TipoDeContrato, TipoDePago, UnidadDelSalario } from '../datos-de-puesto.js';
import type { EstadoDeInscripcion } from '../datos-patronales.js';
import type { NodoDeFormula } from '../formula/arbol.js';
import type { Afectaciones, Naturaleza, TipoDeConcepto } from '../naturalezas.js';
import type { ClaseDeDescuento, FormaDeDescuento, MedidaEnLaLiquidacion } from '../datos-de-descuento.js';
import type { ActividadDeSalarioMinimo } from '../salario-minimo.js';
import type { YaPagado } from './ya-pagado.js';
import type { Fraccion } from './fraccion.js';
import type { HistoriaDeComisiones } from './periodo-ganado.js';

/**
 * Todo lo que el motor necesita para calcular un recibo, ya leído y puesto en datos planos (el dominio no consulta
 * nada). Los montos de dinero van en **centavos enteros**; las cantidades (días, horas, unidades) y las tasas, como texto
 * decimal. Lo arma `CalcularPlanilla` (PL-6) con los datos del trabajador, la planilla y las cifras de la ley por fecha.
 */

/** Un concepto del catálogo de la empresa, con la foto de sus afectaciones y su fórmula ya analizada. */
export interface ConceptoDeCalculo {
  id: string;
  codigo: string;
  /** Cómo lo llama la empresa; los avisos lo nombran (sin él, el código). */
  nombre?: string;
  claveDeSistema: string | null;
  tipo: TipoDeConcepto;
  naturaleza: Naturaleza;
  formaDeCalculo: FormaDeCalculo;
  /** Predeterminado del concepto, en quetzales (o porcentaje) con hasta cuatro decimales. */
  valor: string | null;
  proporcional: boolean;
  baseDePorcentaje: BaseDePorcentaje | null;
  conceptosBaseIds: readonly string[];
  formula: NodoDeFormula | null;
  afectaciones: Afectaciones;
  ordenEnRecibo: number;
}

/** Un concepto de la condición con lo que la persona tiene pactado; nulo, rige el del concepto. */
export interface ConceptoAsignado {
  concepto: ConceptoDeCalculo;
  valor: string | null;
  cantidad: string | null;
  /** Fecha del consentimiento del trabajador; la pide la especie de alimentos del campo (C1). */
  consentimientoEn: string | null;
}

export interface CondicionDeCalculo {
  tipoDePago: TipoDePago;
  jornada: Jornada;
  horasSemanales: string | null;
  actividad: ActividadDeSalarioMinimo;
  /** En centavos; nulo en el destajo. */
  salarioBase: number | null;
  unidadDelSalario: UnidadDelSalario | null;
}

/** Un trozo del período con una sola condición vigente y dentro de la relación laboral (el cambio a mitad de período parte el recibo). */
export interface TramoDeCalculo {
  desde: string;
  hasta: string;
  condicion: CondicionDeCalculo;
  asignados: readonly ConceptoAsignado[];
}

export interface NovedadDeCalculo {
  id: string;
  fecha: string;
  clase: ClaseDeNovedad;
  motivoDeAusencia: MotivoDeAusencia | null;
  conceptoId: string | null;
  /** Días, horas o unidades con hasta dos decimales. */
  cantidad: string | null;
  /** Monto único de la clase `monto`, en quetzales. */
  monto: string | null;
  /** Precio copiado al guardar (El día de la cuadrilla): con valor, manda sobre el pactado. */
  precio?: string | null;
  /** «Descansó otro día»: este día, anotado en su descanso, es común. */
  descansoMovidoA?: string | null;
  /** Fracción de día que aporta una tarea o unas horas ordinarias. */
  parteDelDia?: string | null;
  /** Parte del día que se debe aunque no se trabajara, porque la cortó la empresa. */
  parteGarantizada?: string | null;
  /**
   * Salario mínimo diario (centavos) que rige en la fecha trabajada, según la actividad y el lugar; `null` si no se sabe
   * (no se adivina). Sin el dato no se completa nada.
   */
  minimoDiario?: number | null;
  /** De una novedad de El día de la cuadrilla: la actividad de cada labor que se hizo ese día (nula si la labor no la dice). */
  actividadesDeLabor?: readonly (ActividadDeSalarioMinimo | null)[];
  /** De una comisión: el mes (`AAAA-MM`) en que se ganó. */
  ganadaEn?: string | null;
  /** De una comisión: los días en que se ganó (PL-COM-d). */
  ganadaDesde?: string | null;
  ganadaHasta?: string | null;
  /** De una comisión: los días trabajados que se declararon para sacar su asueto. */
  diasTrabajados?: string | null;
  /** Con un monto de aguinaldo o Bono 14: el primer día del período que paga. */
  periodoDePrestacion?: string | null;
}

/** Las cifras de la ley vigentes en la fecha de devengo (`LectorDeCifras`), en texto con sus decimales. */
export interface ParametrosDeCalculo {
  /** Quetzales por mes. */
  bonificacionIncentivoMensual: string;
  igssLaboralPct: string;
  igssPatronalPct: string;
  irtraPct: string;
  intecapPct: string;
  recargoHoraExtraPct: string;
  provisionIndemnizacionFiscalPct: string;
  /** Los límites de los embargos (CT arts. 96 y 97), en porcentaje de la base embargable. */
  embargoAlimentosMaxPct: string;
  embargoComunMaxPct: string;
  embargoAdicionalConAlimentosPct: string;
  embargoTotalMaxConAlimentosPct: string;
}

/** Cómo se leen los embargos en esta empresa (§23.3, PL-8). */
export interface ReglasDeEmbargo {
  /** `literal`: hasta el porcentaje de la base aunque el neto baje del mínimo; `total_con_piso`: sin bajarlo del mínimo. */
  base: 'literal' | 'total_con_piso';
  /** `adicional`: con alimentos, los comunes toman un porcentaje adicional; `excluyentes`: con alimentos no hay otro embargo. */
  combinacion: 'adicional' | 'excluyentes';
  /** La elección de la empresa no está entre las que la instalación permite: se usa la de la instalación y se avisa. */
  fueraDeLoPermitido: boolean;
}

/**
 * A qué fechas se les completa el salario mínimo (`planilla.minimo.complemento`): todas, solo las de tareas u horas, o
 * ninguna. El tiempo que cortó la empresa se paga siempre.
 */
export const COMPLEMENTOS_AL_MINIMO = ['todos', 'destajo_y_horas', 'apagado'] as const;
export type ComplementoAlMinimo = (typeof COMPLEMENTOS_AL_MINIMO)[number];

/** Un asueto de la persona con el salario mínimo diario de su fecha (centavos; `null` si no se sabe). */
export interface AsuetoDeCalculo extends AsuetoDePlanilla {
  minimoDiario?: number | null;
}

/** La configuración de la empresa (§10.4). */
export interface ConfiguracionDeCalculo {
  /** 30 (por omisión) o `null` para los días reales del mes. */
  diasPorMes: number | null;
  septimoDiasDeLaSemana: 5 | 6;
  /** `planilla.septimo.falta_injustificada`: con una falta sin justificar, el séptimo se rebaja en proporción o se pierde. */
  septimoConFalta: 'proporcional' | 'se_pierde';
  /** `planilla.septimo.comision_con_sueldo`: la comisión de quien tiene sueldo por mes o quincena paga su descanso. */
  comisionConSueldo: boolean;
  /** `planilla.asueto.comision_con_sueldo`: paga el asueto de la comisión a quien además tiene sueldo, jornal o destajo. */
  asuetoDeComisionConSueldo: boolean;
  /** Hasta qué día de la incapacidad del IGSS se paga un asueto (1 a 3). */
  asuetoEnSuspensionHastaElDia: number;
  /** El permiso con goce cuenta como día y suma a la base del séptimo (PL-DESC-a). */
  permisoConGoceAcredita: boolean;
  bonificacionJornadaParcial: 'completa' | 'proporcional';
  indemnizacion: 'ninguna' | 'fiscal';
  /** Con `false`, los contratos a plazo fijo y por obra no provisionan indemnización (P-33 c). */
  indemnizacionEnContratosAPlazo: boolean;
  cuotasOmitidas: 'revelar' | 'provisionar';
  diasSinDpiPorAnio: number;
  embargos: ReglasDeEmbargo;
  complementoAlMinimo: ComplementoAlMinimo;
  /** Quien tiene jornal pactado no gana menos por una tarea, por ir por hora o por una labor por día más barata. */
  pisoDelJornal: boolean;
}

/** Un descuento programado vigente de la persona, con lo que ya se descontó (§3.10 y §5.18). */
export interface DescuentoDeCalculo {
  id: string;
  /** El concepto de descuento con que sale la línea; debe estar en el catálogo (`conceptos`). */
  conceptoId: string;
  clase: ClaseDeDescuento;
  forma: FormaDeDescuento;
  /** Centavos: la cuota de cada planilla (`cuota`) o el tope del mes (`monto_mensual`). */
  cuota: number | null;
  /** Porcentaje de la base embargable (`porcentaje`), en texto. */
  porcentaje: string | null;
  /** Lo que falta por descontar (monto total menos lo de planillas aprobadas), en centavos; `null` sin monto total. */
  saldo: number | null;
  /** Lo descontado en las otras planillas del mismo mes calculadas o aprobadas (el tope de `monto_mensual`). */
  descontadoEnElMes: number;
  fechaDeInicio: string;
  /** La fecha en que la empresa recibió la orden; solo en los embargos. */
  fechaDeNotificacion: string | null;
  /** La de la solicitud, la autorización o el documento de la deuda. */
  constanciaFecha: string | null;
  /** Solo en un anticipo: cuándo se entregó antes de registrarlo, o cuándo se pagó. */
  fechaDeEntregaAnterior: string | null;
  fechaDePago: string | null;
  /** Cuándo se registró, con microsegundos: desempata lo que la ley no desempata. */
  registradoEn: string;
  alcanzaAguinaldoYBono14: boolean;
  incluyeBonificacion: boolean;
  alimentosAtrasadosDesde: string | null;
  /** A quien se entrega lo retenido: la línea guarda al que se le acreditó (§43.3 e). */
  beneficiarioTerceroId?: string | null;
  /** Cómo se mide la orden en el finiquito; nulo fuera de los embargos (PL-8f). */
  enLaLiquidacion: MedidaEnLaLiquidacion | null;
  /** Centavos que la orden manda retener de la liquidación; solo con `monto_ordenado`. */
  montoEnLaLiquidacion: number | null;
  /** La orden de alimentos alcanza la indemnización (CT art. 82 en relación con el 97). */
  alcanzaIndemnizacion: boolean;
}

export interface TrabajadorDeCalculo {
  afiliadoIgss: boolean;
  numeroDeAfiliacion: string | null;
  /** El tercero no tiene DPI: sus días pagados cuentan para el control de P-15. */
  sinDocumento: boolean;
  /** Días pagados sin DPI en el año calendario por planillas anteriores (aprobadas). */
  diasSinDocumentoPrevios: string;
  /** Inicio de la relación vigente. */
  inicioDeLaRelacion: string;
  /** Fin de la relación; `null` mientras siga vigente. */
  finDeLaRelacion: string | null;
  /** Desde cuándo corre la antigüedad (hereda la de relaciones anteriores): la escala del art. 67 cuenta desde aquí. */
  antiguedadDesde: string;
  /** Madre trabajadora: el asueto del 10 de mayo es suyo. */
  esMadre: boolean;
  /** El tipo de contrato de la relación: de él depende la provisión de indemnización (B4). */
  tipoDeContrato: TipoDeContrato;
}

export interface EmpresaDeCalculo {
  estadoDeInscripcion: EstadoDeInscripcion;
  aplicaIrtra: boolean;
  aplicaIntecap: boolean;
}

export interface SuspensionDeCalculo {
  /** Escala de CT art. 67 vigente. */
  escala: readonly EscalonDeSuspension[];
  /** Días de esta suspensión ya cubiertos por planillas anteriores. */
  diasYaCubiertos: string;
  /** Día en que empezó esta suspensión según planillas anteriores (la escala se mide a esa fecha); `null` si empieza aquí. */
  inicioDeLaSuspension: string | null;
}

/** La condición que la persona tenía en unas fechas, aunque fuera de otro grupo de pago. */
export interface CondicionDeOtraFecha extends Pick<CondicionDeCalculo, 'tipoDePago' | 'unidadDelSalario'> {
  desde: string;
  hasta: string;
  /** Una planilla ordinaria aprobada o pagada ya cubrió esas fechas. */
  pagada: boolean;
  /** La fecha ancla del grupo de esa planilla (con ella empiezan sus semanas); `null` si ninguna la cubrió. */
  fechaAncla: string | null;
}

export interface EntradaDeCalculo {
  /**
   * Solo en el recibo de vacaciones: los días calendario del goce que paga. Son sus días pagados y lo gozado es el salario
   * que se compara con el mínimo para los embargos (CT art. 96 a).
   */
  diasDelGocePagado?: number;
  periodo: { desde: string; hasta: string };
  /**
   * Planilla complementaria: solo paga lo que la ordinaria olvidó (las novedades pendientes). No vuelve a pagar los días
   * del sueldo ni los conceptos de la condición (§3.7). El séptimo y los asuetos del jornalero se recalculan con toda la
   * semana (lo ya pagado más lo olvidado) y paga solo la diferencia contra `yaPagado` (§24); la bonificación sigue a los
   * días que se pagan. Las condiciones siguen dando las tarifas con que se valúan las novedades.
   */
  complementaria: boolean;
  periodicidad: Periodicidad;
  /** Fecha ancla del grupo: de ella sale el día en que empieza la semana de trabajo del séptimo. */
  fechaAncla: string;
  tramos: readonly TramoDeCalculo[];
  /** El catálogo de conceptos de la empresa (los de sistema y los que llevan las novedades y las fórmulas). */
  conceptos: readonly ConceptoDeCalculo[];
  /** Novedades vigentes del período. */
  novedades: readonly NovedadDeCalculo[];
  /**
   * Novedades de antes del período que el cálculo necesita: las de la semana de trabajo que empezó antes (séptimo entre
   * dos planillas), las de la semana anterior al asueto (promedio, art. 129) y las del día previo a una suspensión.
   */
  novedadesPrevias: readonly NovedadDeCalculo[];
  /** Las condiciones de las fechas que no son de los tramos de esta planilla, del período y los días previos. */
  condicionesDeOtrasFechas: readonly CondicionDeOtraFecha[];
  /** Lo que otras planillas aprobadas ya pagaron de séptimo y asueto; en una ordinaria, solo séptimo de semanas anteriores. */
  yaPagado: YaPagado;
  /**
   * Los asuetos que alcanzan a la persona, del período y de los 6 días anteriores (la semana que empezó antes, para su
   * séptimo): calendario de ley y fiesta de su localidad.
   */
  asuetos: readonly AsuetoDeCalculo[];
  trabajador: TrabajadorDeCalculo;
  empresa: EmpresaDeCalculo;
  parametros: ParametrosDeCalculo;
  configuracion: ConfiguracionDeCalculo;
  suspension: SuspensionDeCalculo;
  /** Salario mínimo diario de la actividad y la circunscripción, en centavos; nulo si no se sabe (no se adivina). */
  minimoDiario: number | null;
  /** El mensual publicado de esa misma fila, en centavos: contra él se compara a quien cobra por mes o quincena. */
  minimoMensual: number | null;
  localidadSinDepartamento: boolean;
  /**
   * Lo aplicado por las otras planillas del mismo mes que estén calculadas o aprobadas (no anuladas), por id de concepto
   * (tope de la bonificación y del ISR). Incluye las pendientes de aprobar: si no, la planilla de cierre retendría de más.
   */
  aplicadoEnElMes: ReadonlyMap<string, number>;
  /** Los descuentos programados vigentes de la persona; una complementaria no los vuelve a descontar. */
  descuentos: readonly DescuentoDeCalculo[];
  /**
   * Las órdenes de embargo de la persona que cuentan al medir lo que está en disputa, también las cerradas, con lo que
   * tienen sin confirmar (§43.5). Sin ellas se mide solo con las que se calculan.
   */
  ordenesDeEmbargo?: readonly OrdenParaMedir[];
  /**
   * Los días de goce de vacaciones que se pagan aparte, del período y de los días previos, con el salario de un día de su
   * goce (CT art. 134). Un goce «con su sueldo» no está: esos días los paga esta planilla.
   */
  goces?: ReadonlyMap<string, Fraccion>;
  /** Lo del período en que se ganaron las comisiones (PL-COM-d); sin él, solo lo de esta entrada. */
  historiaDeComisiones?: HistoriaDeComisiones | undefined;
}
