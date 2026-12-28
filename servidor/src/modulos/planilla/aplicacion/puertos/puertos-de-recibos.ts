import type { HechoEncadenado } from '../../../core/compartido/dominio/anulaciones-encadenadas.js';
import type { RelacionLiquidadaEnElEvento } from '../../../core/contratos/planilla.contratos.js';
import type { ComputoDeFiniquito } from '../../dominio/calculo/finiquito/tipos.js';
import type { ReciboCalculado } from '../../dominio/calculo/salida.js';
import type { ReciboRecalculado, LineaGuardada } from '../../dominio/ajuste-de-linea.js';
import type { LineaParaElEvento } from '../../dominio/eventos-de-planilla.js';
import type { NumeracionDePlanilla, TotalesDePlanilla } from '../../dominio/planilla.js';
import type { RepartoDelRecibo } from '../../dominio/reparto/repartir-el-recibo.js';
import type { DestinoDeLaPersona } from '../../dominio/reparto/tipos.js';
import type { ComputoDeFiniquitoDto } from '../dto/computo-de-finiquito.dto.js';
import type { VistaDeMontos } from '../dto/planilla.dto.js';
import type { CambioDeLaFicha, ReciboDto } from '../dto/recibo.dto.js';
import type { PersonaParaCalcular, PlanillaParaLeer } from './puertos-de-calculo.js';

/** Un recibo calculado con su numeración y su costo, listo para guardar. */
export interface ReciboParaGuardar {
  persona: Pick<
    PersonaParaCalcular,
    | 'trabajadorId'
    | 'relacionId'
    | 'condicionId'
    | 'grupoDePagoId'
    | 'localidadId'
    | 'departamentoId'
    | 'tramosCubiertos'
  >;
  numeracion: NumeracionDePlanilla;
  recibo: ReciboCalculado;
  reparto: RepartoDelRecibo;
  /** El detalle de cada prestación, solo en un finiquito. */
  computos?: ComputoDeFiniquito[];
  /** El período del recibo si no es el de la planilla: un finiquito es de un solo día, la fecha de fin de la relación. */
  periodo?: { desde: string; hasta: string };
}

/** Un recibo guardado con sus líneas, para ajustarlo. */
/** El número que ya tiene el recibo de una relación en la planilla. */
export interface NumeracionDeRecibo extends NumeracionDePlanilla {
  trabajadorId: string;
  relacionId: string;
  periodoDesde: string;
}

export interface ReciboConLineas {
  reciboId: string;
  trabajadorId: string;
  lineas: LineaGuardada[];
  relacionId: string;
  /** El último día del período del recibo (en un finiquito, la fecha de fin de la relación). */
  periodoHasta: string;
  periodoDesde: string;
  diasPagados: string;
  /** El destino de la persona con que se calculó. */
  persona: DestinoDeLaPersona;
}

/** Guarda los recibos de una planilla. Los disparadores de la base protegen los de una planilla aprobada. */
export interface RepositorioDeRecibos {
  /** La numeración que cada recibo ya tenía en esta planilla (al recalcular se conserva). */
  numerosDeLaPlanilla(planillaId: string): Promise<NumeracionDeRecibo[]>;
  /** Reemplaza todos los recibos de la planilla (con sus líneas y costos) y deja tomadas sus novedades. */
  reemplazar(planilla: PlanillaParaLeer, datos: { recibos: ReciboParaGuardar[]; novedadIds: string[] }): Promise<void>;
  /**
   * El recibo y los demás de la misma persona en la planilla (dos en un finiquito), en orden de su período.
   * @throws RecursoNoEncontrado si el recibo no es de la planilla.
   */
  conLineasDeLaPersona(planillaId: string, reciboId: string): Promise<ReciboConLineas[]>;
  /** Guarda el recibo ajustado: reescribe sus líneas, su reparto, las bases, los totales y el aviso del salario mínimo. */
  guardarAjuste(reciboId: string, ajuste: ReciboRecalculado, reparto: RepartoDelRecibo): Promise<void>;
  /** Cuántas líneas de la planilla se ajustaron a mano (recalcular las descarta). */
  contarAjustes(planillaId: string): Promise<number>;
  /** Marca los recibos como no vigentes (se anuló la planilla) y deja libres sus novedades. */
  invalidar(planillaId: string): Promise<void>;
}

export interface ConsultasDeRecibos {
  listar(planillaId: string): Promise<ReciboDto[]>;
  /** La suma de los recibos que el usuario ve, con dos decimales. */
  totales(planillaId: string): Promise<TotalesDePlanilla>;
  /** Todas las líneas de la planilla con el destino de su costo, para armar los eventos (aprobar y anular). */
  lineasParaElEvento(planillaId: string): Promise<LineaParaElEvento[]>;
  /** Las líneas de embargo que no vienen de un descuento programado (dato anterior a la regla): persona y concepto, sin la orden. */
  embargosSinOrden(planillaId: string): Promise<{ trabajador: string; concepto: string }[]>;
  /** El neto de cada recibo con el tercero del trabajador, sin limitar por alcance: Contabilidad acredita lo que se debe. */
  netosParaElEvento(planillaId: string): Promise<{ terceroId: string; netoCentavos: number }[]>;
  /** Las relaciones liquidadas por los recibos de un finiquito (vacío en las demás planillas). */
  relacionesLiquidadas(planillaId: string): Promise<RelacionLiquidadaEnElEvento[]>;
  /** El detalle de cada prestación de los recibos de un finiquito que el usuario ve. */
  computosDeFiniquito(planillaId: string): Promise<ComputoDeFiniquitoDto[]>;
  /** Lo más que el plan deja cobrar en una planilla (centavos); `null` si el descuento no tiene plazo mínimo. */
  cuotaDelPlan(descuentoId: string): Promise<number | null>;
}

export interface ConteoDeHallazgos {
  recibosBajoElMinimo: number;
  recibosSinDocumentoExcedido: number;
  /** Recibos con una línea de embargo fijada a mano por encima del tope de la ley (impiden aprobar). */
  recibosConEmbargoFijadoSobreElTope: number;
}

/** Un lugar sin departamento: no se sabe qué salario mínimo rige allí. */
export interface LocalidadSinDepartamento {
  id: string;
  nombre: string;
  personas: number;
}

/** Alguien que va sin afiliar al IGSS en una planilla de una empresa inscrita o en trámite. */
export interface PersonaSinIgss {
  trabajadorId: string;
  nombre: string;
  conDpi: boolean;
  /** La inscripción de la empresa estaba en trámite al calcular. */
  enTramite: boolean;
}

/** Lo que la ficha y la aprobación preguntan de los recibos de una planilla. */
export interface ConsultasDeAprobacion {
  /** Quienes intervinieron en la planilla (S1). */
  intervinientes(planillaId: string): Promise<Set<string>>;
  /** Cuántos recibos tienen los avisos `salario_bajo_el_minimo` y `dias_sin_dpi_excedidos`. */
  hallazgos(planillaId: string): Promise<ConteoDeHallazgos>;
  localidadesSinDepartamento(planillaId: string): Promise<LocalidadSinDepartamento[]>;
  /** Por nombre; vacía si la empresa no está inscrita ni en trámite. */
  personasSinIgss(planillaId: string): Promise<PersonaSinIgss[]>;
  /** ¿El usuario ve todos los recibos de la planilla? (la base los cuenta sin limitar por alcance). */
  veTodosLosRecibos(planillaId: string): Promise<boolean>;
  /** ¿Algún recibo de la planilla tiene un pago vigente? Con pagos no se anula (PL-9). */
  tienePagosVigentes(planillaId: string): Promise<boolean>;
  /** Todos los pagos anulados de la planilla, con su fecha y la de su anulación (sin límite de filas). */
  pagosAnulados(planillaId: string): Promise<HechoEncadenado[]>;
  /** ¿La declaración del IGSS de ese mes (primer día) está presentada o pagada? Entonces el mes está bloqueado (PL-10). */
  mesDeIgssPresentado(mes: string): Promise<boolean>;
}

/** Los cambios que cuentan para quien aprueba (S1): altas, salario, cuenta, novedades de monto y ajustes. */
export interface ConsultasDeCambios {
  /**
   * Desde la última planilla aprobada del grupo; `desde` es cuándo se aprobó, o `null` si no hay. Sin ver montos no se
   * entregan los cambios de salario ni de cuenta (recursos sensibles de la auditoría).
   */
  desdeLaUltimaAprobada(
    planilla: { planillaId: string; grupoDePagoId: string },
    trabajadorIds: string[],
    vista: VistaDeMontos,
  ): Promise<{ desde: string | null; cambios: CambioDeLaFicha[] }>;
}
