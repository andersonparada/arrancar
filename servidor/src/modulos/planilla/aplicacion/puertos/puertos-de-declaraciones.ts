import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { PoliticasDeLaCuotaMinima } from './puertos-de-la-cuota-minima.js';
import type {
  DeclaracionDeIgss,
  EstadoDeDeclaracion,
  PagoDeIsrRetenido,
  ResumenDelMes,
} from '../../dominio/declaraciones/datos-de-declaracion.js';

/** Una declaración por guardar: el mes y las cifras que el servidor sumó de las planillas aprobadas. */
export interface DeclaracionPorGuardar {
  mes: string;
  resumen: ResumenDelMes;
  /** El estimado de la cuota mínima; `null` si faltaban planillas del mes. */
  ajusteEstimadoCentavos: number | null;
  ajusteMaximoCentavos: number | null;
}

/** Lo que se escribe al presentar la declaración. */
export interface PresentacionPorGuardar {
  numeroDePlanillaIgss: string;
  fecha: string;
  observaciones: string | null;
  boletaCentavos: number;
  recargosCentavos: number;
  ajusteCentavos: number;
  ajusteDeProduccionCentavos: number;
  motivoDelAjuste: string | null;
}

/** Guarda y recupera las declaraciones del IGSS. La seguridad por empresa (RLS) la pone la base. */
export interface RepositorioDeDeclaraciones {
  /** Guarda la declaración preparada y devuelve su id. */
  agregar(declaracion: DeclaracionPorGuardar): Promise<string>;
  /** Toma el candado de la declaración (y la trae) hasta el fin de la transacción. */
  bloquear(id: string): Promise<DeclaracionDeIgss | null>;
  buscar(id: string): Promise<DeclaracionDeIgss | null>;
  /** La declaración del mes que no está anulada, si la hay. */
  delMes(mes: string): Promise<DeclaracionDeIgss | null>;
  presentar(id: string, presentacion: PresentacionPorGuardar): Promise<void>;
  pagar(id: string, pago: { movimientoId: string; fecha: string; recargosCentavos: number }): Promise<void>;
  anular(id: string, anulacion: { fecha: string; motivo: string }): Promise<void>;
  /** Las declaraciones que usaron ese movimiento de Bancos (vigentes o no). */
  delMovimiento(movimientoId: string): Promise<DeclaracionDeIgss[]>;
}

/** Un pago del ISR retenido por guardar. El id se escoge antes: Bancos lo guarda como origen del movimiento. */
export interface PagoDeIsrPorGuardar {
  id: string;
  mes: string;
  montoCentavos: number;
  fecha: string;
  movimientoId: string;
}

/** Guarda y recupera los pagos del ISR retenido. */
export interface RepositorioDePagosDeIsr {
  agregar(pago: PagoDeIsrPorGuardar): Promise<void>;
  bloquear(id: string): Promise<PagoDeIsrRetenido | null>;
  buscar(id: string): Promise<PagoDeIsrRetenido | null>;
  /** El pago vigente del mes, si lo hay. */
  vigenteDelMes(mes: string): Promise<PagoDeIsrRetenido | null>;
  anular(id: string, anulacion: { fecha: string; motivo: string }): Promise<void>;
  listar(): Promise<PagoDeIsrRetenido[]>;
  delMovimiento(movimientoId: string): Promise<PagoDeIsrRetenido[]>;
}

/** El criterio del mes al que pertenece el ISR retenido de una planilla. */
export type MesDeRetencionDelIsr = 'devengo' | 'pago';

/** Qué hace el pago del ISR retenido de un mes que todavía no termina. */
export type PagoDelIsrAntesDelCierre = 'bloquear' | 'avisar';

/** Qué pasa con quien no ve la empresa entera (`planilla.declaraciones.con_alcance_parcial`). */
export type DeclaracionesConAlcanceParcial = 'ocultar' | 'permitir';

/** Lo que los casos de uso preguntan de las planillas de la empresa entera, sin limitar por alcance. */
export interface ConsultasDeDeclaraciones {
  /** Lo que suman los recibos que cotizan de las planillas aprobadas del mes (`planilla.resumen_para_declarar`). */
  resumenDelMes(mes: string): Promise<ResumenDelMes>;
  /** El ISR retenido del mes en centavos (`planilla.isr_retenido_del_mes`), contado por devengo o por pago. */
  isrRetenidoDelMes(mes: string, por: MesDeRetencionDelIsr): Promise<number>;
  /** Los recibos aprobados con ISR, devengados hasta ese mes, que no tienen pago vigente (`planilla.recibos_con_isr_sin_pagar`). */
  recibosConIsrSinPagar(mes: string): Promise<number>;
  listar(filtro: { estado?: EstadoDeDeclaracion }): Promise<DeclaracionDeIgss[]>;
  /** El ajuste de producción de las declaraciones presentadas o pagadas de esos meses (aún sin repartir entre siembras). */
  ajusteDeProduccionEntre(desde: string, hasta: string): Promise<number>;
  /** Si el usuario tiene alcance total de localidades y de grupos de pago. */
  veLaEmpresaEntera(): Promise<boolean>;
}

/** Lo que las declaraciones leen de la configuración. */
export interface PoliticasDeDeclaraciones extends PoliticasDeLaCuotaMinima {
  /** Desde qué día del mes avisa la declaración del IGSS pendiente (`planilla.igss.dia_de_aviso`). */
  diaDeAvisoDelIgss(operador: Operador): Promise<number>;
  /** Desde qué día del mes avisa el ISR retenido sin pago (`planilla.isr.dia_de_aviso`). */
  diaDeAvisoDelIsr(operador: Operador): Promise<number>;
  /** Si el ISR retenido de una planilla cuenta en el mes de su devengo o de su pago (`planilla.isr.mes_de_retencion`). */
  mesDeRetencionDelIsr(operador: Operador): Promise<MesDeRetencionDelIsr>;
  /** Si pagar el ISR de un mes no cerrado se bloquea o solo se avisa (`planilla.isr.pago_antes_del_cierre`). */
  pagoDelIsrAntesDelCierre(operador: Operador): Promise<PagoDelIsrAntesDelCierre>;
  /** Si a quien ve solo una parte se le ocultan las cifras o se le permite verlas y actuar. */
  conAlcanceParcial(operador: Operador): Promise<DeclaracionesConAlcanceParcial>;
}
