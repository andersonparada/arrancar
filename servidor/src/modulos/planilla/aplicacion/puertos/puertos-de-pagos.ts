import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { FormaDeAnulacion, LineaDeConcepto, MediosDePago } from '../../../core/contratos/bancos.contratos.js';
import type {
  ConstanciaDeEntrega,
  DestinoDelFaltante,
  FormaDePago,
  FormaDeRetiro,
  PagoDePlanilla,
  ReciboPorPagar,
  RetiroDePlanilla,
} from '../../dominio/pagos/datos-de-pago.js';
import type { PeriodoDelRecibo } from '../../dominio/pagos/limite-del-dia-de-entrega.js';
import type { CuentaDelRecibo } from '../../dominio/pagos/avisos-de-pago.js';

/** Un pago por guardar: lo que el servidor calculó, con los recibos que cubre. */
export interface PagoPorGuardar {
  id: string;
  numero: number;
  anio: number;
  forma: FormaDePago;
  fecha: string;
  montoCentavos: number;
  movimientoId: string | null;
  retiroId: string | null;
  pagador: string | null;
  recibos: { recibo: ReciboPorPagar; localidadId: string; grupoDePagoId: string }[];
  entrega: { usuarioId: string; constancias: ReadonlyMap<string, 'firma' | 'huella'> } | null;
  fechaDeEntrega?: string | null;
  /** Al corregir la fecha: a qué pago reemplaza, quién lo corrigió y por qué. */
  reemplazo?: { pagoAnteriorId: string; usuarioId: string; motivo: string };
  /** Con qué se rotulan sus partidas al corregir la fecha. */
  glosa?: CorreccionEnLaGlosa;
  /** Las marcas de entrega del pago que se corrige: no se marca a nadie nuevo. */
  entregasConservadas?: ReadonlyMap<string, EntregaConservada>;
}

/** El pago que se corrige y el día en que de verdad se entregó, para la glosa. */
export interface CorreccionEnLaGlosa {
  numero: number;
  anio: number;
  entregadoEl: string;
}

/** Cuándo, quién y cómo se anotó que una persona recibió. */
export interface EntregaConservada {
  en: string;
  por: string;
  constancia: ConstanciaDeEntrega;
}

/** Lo que «Corregir el pago» escribe en un pago vigente sin tocar su fecha ni su monto. */
export interface DatosCorregidos {
  pagador: string;
  fechaDeEntrega: string | null;
  usuarioId: string;
  motivo: string;
}

/** Un retiro por guardar. */
export interface RetiroPorGuardar {
  id: string;
  numero: number;
  anio: number;
  forma: FormaDeRetiro;
  movimientoId: string;
  custodio: string;
  custodioUsuarioId: string | null;
  fecha: string;
  montoCentavos: number;
}

/** Lo que se escribe al liquidar un retiro. */
export interface LiquidacionPorGuardar {
  sobranteCentavos: number;
  faltanteCentavos: number;
  motivoDeFaltante: string | null;
  destinoDelFaltante: DestinoDelFaltante | null;
  custodioTerceroId: string | null;
  movimientoDeDepositoId: string | null;
}

/** Guarda y recupera los pagos. La seguridad por empresa, localidad y grupo (RLS) limita lo que se ve. */
export interface RepositorioDePagos {
  /** Guarda el pago con sus recibos y deja los recibos `pagado`. */
  agregar(pago: PagoPorGuardar): Promise<void>;
  /** Toma el candado del pago (y lo trae) hasta el fin de la transacción. */
  bloquear(id: string): Promise<PagoDePlanilla | null>;
  buscar(id: string): Promise<PagoDePlanilla | null>;
  /** Deja el pago anulado, sus recibos sin vigencia y los recibos de la planilla otra vez pendientes. */
  anular(id: string, anulacion: { fecha: string; motivo: string }): Promise<void>;
  /** Marca la entrega del efectivo de un recibo del pago. */
  marcarEntrega(
    pagoId: string,
    entrega: { reciboId: string; usuarioId: string; constancia: ConstanciaDeEntrega },
  ): Promise<void>;
  corregir(id: string, datos: DatosCorregidos): Promise<void>;
  /** Cambia la constancia anotada por error; quién y cuándo anotó la entrega no cambian. */
  cambiarConstancia(pagoId: string, cambio: { reciboId: string; constancia: ConstanciaDeEntrega }): Promise<void>;
  /** Borra la marca de entrega de un recibo; quién la puso queda en la auditoría. */
  deshacerEntrega(pagoId: string, reciboId: string): Promise<void>;
  /**
   * Saca un recibo de un pago vigente: queda sin vigencia (con su entrega), pendiente de pago, y el pago por el monto
   * que queda.
   */
  quitarRecibo(pagoId: string, quitado: { reciboId: string; montoRestanteCentavos: number }): Promise<void>;
  /** Los pagos (vigentes o no) que usaron ese movimiento de Bancos. */
  delMovimiento(movimientoId: string): Promise<PagoDePlanilla[]>;
}

/** Guarda y recupera los retiros de efectivo. */
export interface RepositorioDeRetiros {
  agregar(retiro: RetiroPorGuardar): Promise<void>;
  /** Toma el candado del retiro (y lo trae) hasta el fin de la transacción. */
  bloquear(id: string): Promise<RetiroDePlanilla | null>;
  buscar(id: string): Promise<RetiroDePlanilla | null>;
  liquidar(id: string, liquidacion: LiquidacionPorGuardar): Promise<void>;
  anular(id: string, anulacion: { fecha: string; motivo: string }): Promise<void>;
  /** Los retiros que usaron ese movimiento de Bancos (como retiro o como depósito del sobrante). */
  delMovimiento(movimientoId: string): Promise<RetiroDePlanilla[]>;
}

export interface LigaDePago {
  id: string;
  numero: number;
  anio: number;
}

export interface LigasDelPago {
  anterior: LigaDePago | null;
  posterior: LigaDePago | null;
}

/** Un registro de la lista de pagos o de retiros con sus montos repartidos. */
export interface FiltroDePagos {
  planillaId?: string;
  estado?: 'vigente' | 'anulado';
  retiroId?: string;
}

/** Lo que los casos de uso preguntan de los pagos y recibos. */
export interface ConsultasDePagos {
  /** Los recibos con su planilla y neto, con el candado de cada uno hasta el fin de la transacción. */
  recibosPorPagar(ids: readonly string[]): Promise<ReciboPorPagar[]>;
  /** La planilla de cada recibo y, en un finiquito, el fin de la relación: para medir el día en que se paga. */
  periodosDe(reciboIds: readonly string[]): Promise<PeriodoDelRecibo[]>;
  /** La localidad y el grupo de cada recibo (se copian al pago para el alcance, S4). */
  alcanceDe(ids: readonly string[]): Promise<Map<string, { localidadId: string; grupoDePagoId: string }>>;
  /** Los datos de la cuenta bancaria de cada trabajador, completos: solo para armar el pago o el archivo del banco. */
  cuentasDe(trabajadorIds: readonly string[]): Promise<Map<string, CuentaBancariaDelTrabajador>>;
  /** Cuántos recibos de la planilla siguen pendientes de pago, sin limitar por alcance. */
  recibosPorPagarDeLaPlanilla(planillaId: string): Promise<number>;
  /** Las planillas de esos recibos (para pasarlas a pagadas o aprobadas). */
  planillasDe(reciboIds: readonly string[]): Promise<string[]>;
  listar(filtro: FiltroDePagos): Promise<PagoDePlanilla[]>;
  nombresDeTrabajadores(ids: readonly string[]): Promise<Map<string, string>>;
  /** Lo que ya se repartió del retiro: la suma de sus pagos vigentes, en centavos. */
  repartidoDelRetiro(retiroId: string): Promise<number>;
  /** De lo repartido, lo apartado o entregado como anticipos. */
  anticiposDelRetiro(retiroId: string): Promise<number>;
  /** Cuántos recibos tiene cada pago, sin limitar por alcance (para exigir que el usuario los vea todos). */
  recibosDeLosPagos(pagoIds: readonly string[]): Promise<Map<string, number>>;
  /** Cuántos recibos vigentes del retiro siguen sin marcar entregados, sin limitar por alcance. */
  entregasPendientesDelRetiro(retiroId: string): Promise<number>;
  listarRetiros(filtro: { estado?: RetiroDePlanilla['estado'] }): Promise<RetiroDePlanilla[]>;
  /**
   * Los netos de los recibos vigentes, pendientes de pago y de planillas aprobadas, en centavos, con cada recibo
   * bloqueado hasta el fin de la transacción: dos retiros a la vez no cuentan lo mismo dos veces. Lo que el usuario ve.
   */
  netoPorPagarAprobado(): Promise<number>;
  /** Lo que los retiros abiertos aún no reparten (monto menos pagos vigentes), en centavos. Lo que el usuario ve. */
  sinRepartirEnRetirosAbiertos(): Promise<number>;
  /** De los anticipos por pagar sin asignar que cuentan en el tope, los que registraron esos usuarios. */
  anticiposPorPagarRegistradosPor(usuarioIds: readonly string[]): Promise<number>;
  /** Cuándo se anotó el pago. */
  anotadoEn(pagoId: string): Promise<Date>;
  /** El número del pago que ese reemplazó (`anterior`) y del que lo reemplazó (`posterior`). */
  ligasDe(pago: { id: string; reemplazaAId: string | null }): Promise<LigasDelPago>;
  /** Si alguno de esos recibos retiene o devuelve ISR. */
  tienenIsr(reciboIds: readonly string[]): Promise<boolean>;
  /** Para las listas de retiros: lo repartido de cada uno. */
  repartidoDe(retiroIds: readonly string[]): Promise<Map<string, number>>;
}

/** La cuenta bancaria de la persona, tal como se guardó. */
export interface CuentaBancariaDelTrabajador extends CuentaDelRecibo {
  banco: string | null;
  tipoDeCuenta: string | null;
  numeroDeCuenta: string | null;
}

/** Una nota de débito, un cheque o un depósito que Bancos registró. */
export interface MovimientoCreado {
  movimientoId: string;
  avisos: string[];
  /** Solo en un cheque: con él la pantalla lo nombra. */
  numeroDeCheque?: number;
}

/** Lo que se ordena a Bancos: el origen de cada orden es el pago o el retiro de Planilla. */
export interface OrdenDeMovimiento {
  documentoId: string;
  fecha: string;
  montoCentavos: number;
  beneficiario: string;
  conceptos: LineaDeConcepto[];
  referencia?: string;
  esRetiroDeEfectivo?: boolean;
}

/** Lo que Bancos dice de un pago por hacer: si pasaría por su aprobación y de cuántas personas. */
export interface DecisionDeAprobacion {
  aplica: boolean;
  aprobadores: number;
}

/** Las órdenes a Bancos; Planilla las pide por el mediador y no importa nada de Bancos. */
export interface OrdenesABancos {
  /** ¿Está Bancos activo en la cuenta? (P-5: sin Bancos solo se paga en efectivo sin banco). */
  estaActivo(operador: Operador): Promise<boolean>;
  medios(operador: Operador, fecha: string): Promise<MediosDePago>;
  /** Si pagar eso pasaría por la aprobación de Bancos y de cuántas personas. */
  evaluarAprobacion(
    operador: Operador,
    pago: {
      tipo: 'cheque' | 'nota_de_debito';
      beneficiario: string;
      montoCentavos: number;
      fecha: string;
      /** El movimiento ya registrado de ese mismo pago, que no se suma a sí mismo en el acumulado. */
      excluirMovimientoId?: string;
    },
  ): Promise<DecisionDeAprobacion>;
  registrarNota(
    operador: Operador,
    orden: OrdenDeMovimiento & { tipo: 'debito' | 'credito'; cuentaBancariaId: string },
  ): Promise<MovimientoCreado>;
  emitirCheque(
    operador: Operador,
    orden: OrdenDeMovimiento & { chequeraId: string; chequeId?: string; noNegociable: boolean },
  ): Promise<MovimientoCreado>;
  anularMovimiento(
    operador: Operador,
    anulacion: {
      documentoId: string;
      movimientoId: string;
      motivo: string;
      fecha: string;
      /** El inverso es obligatorio y con esa `fecha` exacta, aunque el mes del cheque siga abierto. */
      conInverso?: true;
    },
  ): Promise<{ forma: FormaDeAnulacion; fechaDelInverso: string | null }>;
  /** Vuelve a fijar el reparto por concepto del movimiento de un retiro (idempotente). */
  fijarDesglose(
    operador: Operador,
    desglose: { documentoId: string; movimientoId: string; conceptos: LineaDeConcepto[] },
  ): Promise<void>;
  /** La cuenta de Bancos donde se hizo un movimiento, para depositar el sobrante en la misma. */
  cuentaDelMovimiento(movimientoId: string): Promise<string | null>;
}

/** Lo que las reglas de pago leen de la configuración y de la ley. */
export interface PoliticasDePagos {
  diasDeCuentaReciente(operador: Operador): Promise<number>;
  /** El tope de lo que se retira en efectivo (`planilla.retiros.tope`). */
  topeDeRetiros(operador: Operador): Promise<'por_pagar' | 'sin_tope'>;
  /** Qué se hace si el custodio o quien abrió el retiro lo liquida con faltante o lo anula. */
  separacionDeFunciones(operador: Operador): Promise<'bloquear' | 'avisar'>;
  /** Si el faltante se puede cobrar al custodio como cuenta por cobrar (`planilla.pagos.permitir_cobro_al_custodio`). */
  permitirCobroAlCustodio(operador: Operador): Promise<boolean>;
  /** El umbral de bancarización vigente a la fecha, en centavos; `null` si soporte no lo cargó. */
  umbralDeBancarizacion(fecha: string): Promise<number | null>;
}

/** Los terceros de la cuenta (la consulta corre con la seguridad por cuenta de la transacción). */
export interface TercerosDeLaCuenta {
  /** ¿El tercero existe en la cuenta de la transacción? Uno de otra cuenta no se ve. */
  existe(terceroId: string): Promise<boolean>;
}

/** El nombre de un usuario de Arrancar, para el custodio del retiro. */
export interface CustodiosDeRetiros {
  nombreDelUsuario(usuarioId: string): Promise<string | null>;
  /**
   * Si el usuario puede marcar las entregas: tiene `planilla.pagos.pagar` y ve (localidad y grupo) todos los recibos
   * dados. Sin recibos, solo revisa el permiso.
   */
  puedeEntregar(usuarioId: string, reciboIds: readonly string[], descuentoIds?: readonly string[]): Promise<boolean>;
}
