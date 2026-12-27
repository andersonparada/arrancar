import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';

/**
 * Los controles de ventas y caja de la empresa (§14.4, S-23). Los montos viajan como texto con dos decimales y los
 * porcentajes como número de 0 a 100.
 */
export interface ControlesDeVentas {
  /** Descuento que cualquier vendedor puede dar sin permiso especial. */
  topeDeDescuentoSinPermiso: number;
  /** Descuento máximo, aun con permiso. */
  topeMaximoDeDescuento: number;
  /** Gasto desde la caja a partir del cual hace falta comprobante y una segunda persona. */
  topeDeGasto: string;
  /** Cobro sin caja ni banco hasta el cual no se pide una segunda persona; con 0, siempre se pide. */
  topeDeCobroDirecto: string;
  minutosDeBloqueo: number;
  sinExistencia: 'bloquear' | 'descarga_pendiente';
  /**
   * Vender producto vencido al público está prohibido: `autorizar` es solo para venderlo como alimento para animales,
   * para reproceso o para reciclaje. Botarlo o usarlo en la empresa va en Inventarios.
   */
  loteVencido: 'bloquear' | 'autorizar';
  alExcederElLimiteDeCredito: 'avisar' | 'pedir_permiso' | 'bloquear';
  arqueoCiego: 'segun_usuarios' | 'siempre' | 'nunca';
  /** Diferencia de caja que se acepta sin pedir motivo; máximo Q100. */
  toleranciaDeCierre: string;
  /** Lo devuelto de una venta hasta lo cual no se pide otra persona; con 0, siempre se pide. */
  montoDeDevolucionSinAutorizacion: string;
  /** Días para aceptar devoluciones sin otra persona; nulo, sin plazo. */
  diasParaAceptarDevoluciones: number | null;
}

/** Las claves de los controles de empresa, por el nombre que tienen aquí. */
export const CLAVES_DE_CONTROLES = {
  topeDeDescuentoSinPermiso: 'cuentas-por-cobrar.descuentos.tope_sin_permiso',
  topeMaximoDeDescuento: 'cuentas-por-cobrar.descuentos.tope_maximo',
  topeDeGasto: 'cuentas-por-cobrar.movimientos.tope_de_gasto',
  topeDeCobroDirecto: 'cuentas-por-cobrar.cobros.tope_directo',
  minutosDeBloqueo: 'cuentas-por-cobrar.mostrador.minutos_de_bloqueo',
  sinExistencia: 'cuentas-por-cobrar.inventario.sin_existencia',
  loteVencido: 'cuentas-por-cobrar.inventario.lote_vencido',
  alExcederElLimiteDeCredito: 'cuentas-por-cobrar.credito.al_exceder_limite',
  arqueoCiego: 'cuentas-por-cobrar.cierre.arqueo_ciego',
  toleranciaDeCierre: 'cuentas-por-cobrar.cierre.tolerancia',
  montoDeDevolucionSinAutorizacion: 'cuentas-por-cobrar.devoluciones_de_venta.monto_sin_autorizacion',
  diasParaAceptarDevoluciones: 'cuentas-por-cobrar.devoluciones_de_venta.dias_para_aceptar',
} as const satisfies Record<keyof ControlesDeVentas, string>;

/** Los topes que, al subir, dejan de pedir a otra persona: subirlos pide la autorización de esa persona. */
const TOPES_QUE_PIDEN_SEGUNDA_PERSONA = [
  'topeDeCobroDirecto',
  'topeDeGasto',
  'montoDeDevolucionSinAutorizacion',
] as const;
export type TopeConSegundaPersona = (typeof TOPES_QUE_PIDEN_SEGUNDA_PERSONA)[number];

export interface TopeSubido {
  nombre: TopeConSegundaPersona;
  antes: string;
  despues: string;
}

/** Los topes que el cambio sube; bajarlos o dejarlos igual no cuenta. */
export function topesSubidos(antes: ControlesDeVentas, despues: ControlesDeVentas): TopeSubido[] {
  return TOPES_QUE_PIDEN_SEGUNDA_PERSONA.filter((nombre) => aCentavos(despues[nombre]) > aCentavos(antes[nombre])).map(
    (nombre) => ({ nombre, antes: antes[nombre], despues: despues[nombre] }),
  );
}

/** Los controles no son coherentes entre sí. */
export class ControlesInvalidos extends DatoInvalido {
  readonly codigo = 'controles_invalidos';
}

const TOLERANCIA_MAXIMA_EN_CENTAVOS = 10_000;

/**
 * @throws ControlesInvalidos si el descuento sin permiso pasa del máximo, un monto es negativo o la tolerancia pasa de
 * Q100. Todo se revisa antes de escribir, para no dejar la configuración a medias.
 */
export function exigirControlesCoherentes(controles: ControlesDeVentas): void {
  if (aCentavos(controles.topeDeGasto) < 0) {
    throw new ControlesInvalidos('El tope de gasto no puede ser negativo.');
  }
  if (aCentavos(controles.topeDeCobroDirecto) < 0) {
    throw new ControlesInvalidos('El tope del cobro sin caja ni banco no puede ser negativo.');
  }
  if (aCentavos(controles.toleranciaDeCierre) < 0) {
    throw new ControlesInvalidos('La tolerancia de cierre no puede ser negativa.');
  }
  if (controles.topeDeDescuentoSinPermiso > controles.topeMaximoDeDescuento) {
    throw new ControlesInvalidos('El descuento sin permiso no puede pasar del descuento máximo.');
  }
  if (aCentavos(controles.toleranciaDeCierre) > TOLERANCIA_MAXIMA_EN_CENTAVOS) {
    throw new ControlesInvalidos('La tolerancia de cierre no puede pasar de Q100.00.');
  }
}
