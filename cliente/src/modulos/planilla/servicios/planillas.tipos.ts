/** Los tipos de Planillas tal como los manda y los recibe el servidor. Los montos viajan como texto, o `null` sin `montos.ver`. */

export type EstadoDePlanilla = 'borrador' | 'calculada' | 'aprobada' | 'pagada' | 'anulada';
export type TipoDePlanilla = 'ordinaria' | 'complementaria' | 'aguinaldo' | 'bono_14' | 'finiquito' | 'vacaciones';
export type TipoDeLinea = 'ingreso' | 'descuento' | 'aporte_patronal' | 'provision';
export type PapelDeInterviniente =
  | 'novedad'
  | 'ajuste'
  | 'calculo'
  | 'trabajadores'
  | 'alta_de_trabajador'
  | 'cambio_de_cuenta'
  | 'cambio_de_salario'
  | 'novedad_de_monto'
  | 'reparto_de_cuadrilla'
  | 'dia_de_cuadrilla'
  | 'precio_de_labor';

/** Una planilla como la manda el servidor; los totales vienen en `null` sin permiso de ver montos. */
export interface Planilla {
  id: string;
  advertencias?: { codigo: string; detalle: string }[];
  numero: number;
  anio: number;
  grupoDePagoId: string;
  tipo: TipoDePlanilla;
  complementaA: string | null;
  /** Solo en las de Bono 14 y aguinaldo: primer día del período que pagan. */
  periodoDePrestacion?: string | null;
  desde: string;
  hasta: string;
  fechaDePago: string;
  /** Solo en la ficha de una planilla pagada: el último día en que se entregó. */
  entrega?: { fecha: string; varias: boolean };
  fechaDeDevengo: string;
  mesDeSeguridadSocial: string;
  estado: EstadoDePlanilla;
  calculadaEn: string | null;
  aprobadaEn: string | null;
  aprobadaPor?: string | null;
  anuladaEn: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  motivoBajoMinimo: string | null;
  motivoSinDocumento: string | null;
  aprobadaPorLaMismaPersona: boolean;
  localidadId: string | null;
  totalDevengado: string | null;
  /** Reintegros de descuentos incluidos en lo devengado: no son costo de la empresa. */
  totalReintegros?: string | null;
  totalDescuentos: string | null;
  totalNeto: string | null;
  totalAportes: string | null;
  totalProvisiones: string | null;
}

/** El período que sigue en un grupo y las fechas que se sugieren para crear su planilla. */
export interface SugerenciaDePlanilla {
  grupoDePagoId: string;
  desde: string;
  hasta: string;
  fechaDePago: string;
  mesDeSeguridadSocial: string;
  /** El día desde el que la empresa lleva su planilla aquí. */
  inicioDeLaEmpresa: string | null;
  primeraDelGrupo: boolean;
  /** Solo en la primera: el día anotado más antiguo desde el inicio de la empresa. */
  primerDiaAnotado: string | null;
}

export interface DatosDePlanillaNueva {
  grupoDePagoId: string;
  /** Sin él, ordinaria. */
  tipo?: 'ordinaria' | 'vacaciones';
  desde: string;
  hasta: string;
  fechaDePago: string | null;
  mesDeSeguridadSocial: string | null;
}

export interface FiltroDePlanillas {
  grupoDePagoId?: string;
  estado?: EstadoDePlanilla;
  anio?: number;
}

/** Un aviso del cálculo: su código y, si hace falta, un dato corto. */
export interface AvisoDeRecibo {
  codigo: string;
  detalle: string | null;
  /** Con `saldo_de_deuda_sin_cubrir`: la clase del descuento y por qué quedó el saldo. */
  clase?: string;
  /** `limite_legal`, `sin_disponible`, `sin_autorizacion_aguinaldo_bono14`, `monto_desconocido`, `conservado_por_la_empresa`, `ajustado_por_la_empresa` (la empresa descontó menos que el saldo) o `saldo_del_descuento` (el ajuste pasaba del saldo y se redujo a él). */
  causa?: string;
  /** Con `cuota_del_mes_con_faltante`: lo que falta de la cuota; no llega sin ver embargos o montos. */
  monto?: string;
  /** Con `embargo_activo_en_terminacion`: de qué expediente es; solo llega a quien ve embargos. */
  expediente?: string;
  /** A qué ficha ir para corregir lo que dice el aviso. */
  enlace?: { trabajadorId: string };
}

/** Lo que un embargo del finiquito tomó de cada fuente, en texto de dinero. */
export interface RepartoPorFuente {
  salarial: string;
  indemnizacion: string;
  aguinaldo: string;
  bono14: string;
}

export interface LineaDeRecibo {
  id: string;
  conceptoId: string;
  codigo: string;
  /** El nombre que el recibo imprime; no hace falta ver los conceptos para tenerlo. */
  nombreDelConcepto: string;
  tipo: TipoDeLinea;
  naturaleza: string;
  cantidad: string | null;
  valor: string | null;
  base: string | null;
  monto: string | null;
  origen: string;
  novedadId: string | null;
  /** El descuento programado que la originó (embargo, anticipo, préstamo…). */
  descuentoProgramadoId: string | null;
  /** En un embargo, el expediente de su orden; solo llega a quien ve embargos. */
  expedienteDelEmbargo?: string | null;
  /** Préstamo de tercero u otro voluntario sin monto total: no hay saldo que limite un ajuste a mano. */
  sinSaldoConocido?: boolean;
  motivoDeAjuste: string | null;
  pendienteNoDescontado: string | null;
  /** Lo que se fijó a mano en la línea de un descuento del finiquito; si es más que `monto`, la ley obligó a reducirlo. */
  montoAjustado: string | null;
  /** Solo en un embargo del finiquito: cuánto salió de cada fuente (la suma es el monto de la línea). */
  repartoPorFuente?: RepartoPorFuente | null;
  semanaDesde: string | null;
  /** De un asueto, el día que paga. */
  fechaDelAsueto?: string | null;
  /** Primer día del período de aguinaldo o Bono 14 que paga la línea: distingue dos del mismo concepto. */
  periodoDePrestacion?: string | null;
  /** La fecha trabajada que completa; solo la llevan los dos complementos. */
  fecha?: string | null;
}

/** El recibo de una persona en una planilla, con sus líneas y avisos. */
export interface Recibo {
  id: string;
  /** Inicio del período del recibo; en uno de vacaciones, su primer día de goce. */
  periodoDesde?: string;
  numero: number;
  anio: number;
  trabajadorId: string;
  nombreDelTrabajador: string;
  grupoDePagoId: string;
  localidadId: string;
  afiliadoIgss: boolean;
  cotizaIgss: boolean;
  sinDocumento: boolean;
  diasPagados: string;
  diasLaborados: string;
  devengado: string | null;
  descuentos: string | null;
  neto: string | null;
  aportes: string | null;
  provisiones: string | null;
  avisos: AvisoDeRecibo[];
  estadoDePago: string;
  lineas: LineaDeRecibo[];
}

export interface CambioDeLaFicha {
  papel: PapelDeInterviniente;
  /** `null` en el reparto de una cuadrilla: es de varias personas. */
  trabajadorId: string | null;
  /** En un reparto, el nombre de la cuadrilla. */
  nombreDelTrabajador: string;
  localidadId: string | null;
  usuarioId: string;
  nombreDelUsuario: string;
  en: string;
  referenciaId: string | null;
  reparto?: { cuadrilla: string; fecha: string; personas: number; altas: number };
  dia?: {
    cuadrilla: string;
    fecha: string;
    personas: number;
    jornadaNormal?: number;
    todosPidieronSalir?: boolean;
    cuadrillaId?: string;
    sinHorarioFijo?: boolean;
  };
  precio?: { labor: string; fecha: string };
}

export type { JornadaPendiente, JornadasDeLaPlanilla } from './jornadas.tipos';

/** La ficha de aprobación: qué cambió desde la última planilla aprobada y qué pide revisar. */
export interface FichaDeAprobacion {
  planillaId: string;
  desde: string | null;
  cambios: CambioDeLaFicha[];
  recibosBajoElMinimo: number;
  recibosSinDocumentoExcedido: number;
  /** Recibos con un embargo fijado a mano sobre el tope de la ley: no se puede aprobar hasta corregirlos. */
  recibosConEmbargoFijadoSobreElTope: number;
  /** Lo que la política de la empresa exige escribir al aprobar. */
  exigeMotivoBajoMinimo: boolean;
  exigeMotivoSinDocumento: boolean;
}

export interface PersonaSinRecibo {
  trabajadorId: string;
  codigo: string;
  /** La fecha que explica el motivo: la de fin de la relación que hay que liquidar primero. */
  fecha?: string;
  /** Por qué quedó fuera y qué hacer; sin él, no tenía nada que pagar. */
  aviso?: string;
}

/** Lo que responde calcular: la planilla con sus totales y quienes quedaron sin recibo. */
export interface ResultadoDelCalculo {
  planilla: Planilla;
  sinRecibo: PersonaSinRecibo[];
  ajustesDescartados: number;
}

export interface DatosDeAprobacion {
  motivoBajoMinimo?: string | null;
  motivoJornadasSinRepartir?: string | null;
  motivoSinDocumento?: string | null;
}

export interface DatosDeAnulacion {
  motivo: string;
  fecha?: string | null;
}

export interface DatosDeAjusteDeLinea {
  monto: string;
  motivo: string;
  /** Número o fecha del papel en que la persona pidió pagar antes de su plan. */
  peticionDePagoAnticipado?: string;
}

/** La planilla de finiquito recién creada y lo que la empresa debe tener presente al liquidar (el embargo judicial). */
export type PlanillaDeFiniquito = Planilla;

export type * from './planillas-computos.tipos';
