import { sumarDias } from '../../core/calendario/dominio/fecha-iso.js';
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export const CLASES_DE_TRAMITE = ['anular_venta', 'devolver', 'anular_devolucion', 'anulacion_extemporanea'] as const;
export type ClaseDeTramite = (typeof CLASES_DE_TRAMITE)[number];

/** `esperando_confirmacion` queda reservado por si la SAT pregunta al receptor (§8.4-8). */
export const ESTADOS_DE_TRAMITE = [
  'en_tramite',
  'esperando_confirmacion',
  'por_completar',
  'hecho',
  'rechazado',
] as const;
export type EstadoDeTramite = (typeof ESTADOS_DE_TRAMITE)[number];

/** Mientras un trámite está así, su venta no admite cobros, devoluciones, notas ni otro trámite. */
export const ESTADOS_DE_TRAMITE_VIVO: readonly EstadoDeTramite[] = [
  'en_tramite',
  'esperando_confirmacion',
  'por_completar',
];

/** Con certificador la única causa: la factura se anula de verdad en la SAT. */
/** Las clases de trámite que se siguen desde la anulación de una venta. */
export const CLASE_DE_ANULACION: ClaseDeTramite = 'anular_venta';

export const CAUSA_DEL_TRAMITE = 'fel_anulada_en_la_sat';

export class ErrorDeCapturaConCertificador extends DatoInvalido {
  readonly codigo = 'error_de_captura_con_certificador';

  constructor() {
    super(
      'Esta factura la emitió el certificador y existe en la SAT: no se puede tratar como un error de captura; se anula.',
    );
  }
}

export class FechaDeAnulacionDelCertificador extends DatoInvalido {
  readonly codigo = 'fecha_de_anulacion_del_certificador';

  constructor() {
    super('La fecha de la anulación la pone el certificador: no la escriba.');
  }
}

export class PlazoDeAnulacionVencido extends ReglaDeNegocioInfringida {
  readonly codigo = 'plazo_de_anulacion_vencido';
}

export class AnulacionYaPedida extends ReglaDeNegocioInfringida {
  readonly codigo = 'anulacion_en_tramite';

  constructor() {
    super('La anulación de esta venta ya se pidió al certificador: espere su respuesta.');
  }
}

/** Lo que se autorizó ya no es lo que hay: no se elige solo otro turno ni otro medio (§8.4-3). */
export class CambioLoAutorizado extends ReglaDeNegocioInfringida {
  readonly codigo = 'cambio_lo_autorizado';

  constructor() {
    super('El turno o los pagos cambiaron desde que se autorizó: hay que autorizar otra vez para terminar.');
  }
}

/** @throws ErrorDeCapturaConCertificador o FechaDeAnulacionDelCertificador */
export function exigirCausaDelCertificador(pedido: {
  causa?: string | null | undefined;
  fechaDeAnulacionSat?: string | null | undefined;
}): void {
  if (pedido.causa && pedido.causa !== CAUSA_DEL_TRAMITE) throw new ErrorDeCapturaConCertificador();
  if (pedido.fechaDeAnulacionSat) throw new FechaDeAnulacionDelCertificador();
}

export interface PlazoDeLaAnulacion {
  hoy: string;
  /** Vencimiento de la declaración del IVA del mes de la factura. */
  venceEl: string;
  fechaDeEmision: string;
  esConsumidorFinal: boolean;
  diasParaConsumidorFinal: number;
}

/** @throws PlazoDeAnulacionVencido */
export function exigirPlazoDeAnulacion(plazo: PlazoDeLaAnulacion): void {
  const { hoy, venceEl, fechaDeEmision, esConsumidorFinal, diasParaConsumidorFinal } = plazo;
  if (hoy > venceEl) {
    throw new PlazoDeAnulacionVencido(
      'Ya venció la declaración del IVA del mes de la factura: no se puede anular en la SAT; emita una nota de crédito.',
    );
  }
  if (esConsumidorFinal && hoy > sumarDias(fechaDeEmision, diasParaConsumidorFinal)) {
    throw new PlazoDeAnulacionVencido(
      `La factura es a consumidor final y pasaron más de ${diasParaConsumidorFinal} día(s): ya no se puede anular en línea.`,
    );
  }
}
