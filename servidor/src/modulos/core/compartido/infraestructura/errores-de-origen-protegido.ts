import { ReglaDeNegocioInfringida } from '../dominio/errores.js';

/**
 * SQLSTATE con el que los disparadores que protegen el origen contable rechazan un cambio (CT-ORI): el mensaje es el
 * código del error y el detalle, cuando el rechazo es de un mes, `mm/aaaa`, y cuando es de un hecho de un día, `dd/mm/aaaa`.
 * La reapertura de la carga con la apertura armada no lleva detalle.
 */
export const PROTECCION_DEL_ORIGEN = 'AR011';

const SI_ESTA_APAGADO = '(si el módulo está apagado, pida a soporte que lo active).';
const SALIDA = `Anule primero la asignación en Cultivos ${SI_ESTA_APAGADO}`;

const SALIDA_CON_MARCA = `Anule primero la asignación en Cultivos, o deshaga la marca ${SI_ESTA_APAGADO}`;

const MENSAJES: Readonly<Record<string, (detalle: string) => string>> = {
  documento_con_asignaciones: () =>
    `Este documento tiene un costo asignado a un cultivo, o ya contado en un saldo inicial. ${SALIDA_CON_MARCA}`,
  movimiento_con_asignaciones: () => `Este movimiento tiene un costo asignado a un cultivo. ${SALIDA}`,
  linea_con_asignaciones: () =>
    `Esta línea tiene un costo asignado a un cultivo, o ya contado en un saldo inicial. ${SALIDA_CON_MARCA}`,
  mes_con_cargos_de_depreciacion_de_cultivos: (mes) =>
    `La depreciación de ${mes} tiene cargos vigentes en cultivos. Anule primero esos cargos en Cultivos ` +
    SI_ESTA_APAGADO,
  mes_incluido_en_la_apertura: (mes) =>
    `La apertura de la contabilidad ya incluye la depreciación de ${mes}, por eso el mes no se puede reabrir. Para ` +
    'corregirla, con el módulo Contabilidad activo, reabra la carga inicial, corrija el mes en Activos fijos y vuelva ' +
    'a cerrar la carga. Si el mes de la apertura ya está cerrado en Contabilidad, pida al contador una partida de ' +
    'ajuste en el período abierto.',
  mes_en_la_apertura: (mes) =>
    `La depreciación de ${mes} es anterior al inicio de la contabilidad y la apertura ya se armó, por eso el mes no ` +
    'se puede reabrir. Pida al contador que revise si la apertura la incluye. Si falta o hay una diferencia, la ' +
    'corrige con una partida de ajuste en el período abierto.',
  movimiento_incluido_en_la_apertura: (dia) =>
    `La apertura de la contabilidad ya incluye este movimiento del ${dia}, por eso no se puede deshacer. Para ` +
    'corregirlo, con el módulo Contabilidad activo, reabra la carga inicial, corrija el activo en Activos fijos y ' +
    'vuelva a cerrar la carga. Si el mes de la apertura ya está cerrado en Contabilidad, consulte al contador cómo ' +
    'corregirlo en el período abierto.',
  alta_incluida_en_la_apertura: (dia) =>
    `La apertura de la contabilidad ya incluye este activo del ${dia}, por eso no se puede deshacer su registro. Para ` +
    'corregirlo, con el módulo Contabilidad activo, reabra la carga inicial, corríjalo en el módulo que lo registró y ' +
    'vuelva a cerrar la carga. Si el mes de la apertura ya está cerrado en Contabilidad, consulte al contador cómo ' +
    'corregirlo en el período abierto.',
  movimiento_en_la_apertura: (dia) =>
    `Este movimiento del ${dia} es anterior al inicio de la contabilidad y la apertura ya se armó, por eso no se ` +
    'puede deshacer. Consulte al contador cómo corregirlo.',
  compra_incluida_en_la_apertura: () =>
    'La apertura de la contabilidad ya incluye esta compra, por eso no se puede eliminar. Anúlela y escriba el ' +
    'motivo: la contabilidad se corrige con la fecha de la anulación.',
  carga_con_apertura_armada: () =>
    'La contabilidad ya armó su apertura con los saldos de esta carga inicial y el módulo Contabilidad está ' +
    'apagado, por eso la carga no se puede reabrir. Pida a soporte que active Contabilidad. Después reabra la ' +
    'carga, corrija los saldos y vuelva a cerrarla. Al terminar, el módulo se puede apagar de nuevo.',
};

/** Un disparador de la base rechazó anular, cambiar o reabrir algo de lo que depende otro dato. No trae montos. */
export class OrigenProtegido extends ReglaDeNegocioInfringida {
  readonly codigo: string;

  constructor(codigo: string, detalle = '') {
    const mensaje = Object.hasOwn(MENSAJES, codigo) ? MENSAJES[codigo] : undefined;
    super(mensaje ? mensaje(detalle) : 'Otro dato del sistema depende de este y no se puede cambiar.');
    this.codigo = mensaje ? codigo : 'origen_protegido';
  }
}

const mensajeAlEliminar = (documento: string, pronombre: string): string =>
  `${documento} tiene costos asignados a cultivos, aunque estén anulados, y no se puede eliminar. Si la asignación ` +
  `sigue vigente, anúlela primero en Cultivos ${SI_ESTA_APAGADO} Después, anule ${pronombre} en lugar de eliminarlo.`;

/** La llave no distingue si la asignación está vigente: el texto cubre los dos casos. */
export const MENSAJES_DE_LLAVE_DE_ORIGEN_PROTEGIDO: Readonly<Record<string, string>> = {
  asignaciones_linea_fk: mensajeAlEliminar('El documento', 'el documento'),
  asignaciones_movimiento_fk: mensajeAlEliminar('El movimiento', 'el movimiento'),
  compras_ya_contadas_linea_fk:
    'El documento tiene una compra marcada como ya contada en un cultivo, aunque se haya deshecho, y no se puede ' +
    `eliminar. Si la marca sigue vigente, deshágala primero en Cultivos ${SI_ESTA_APAGADO} Después, anule el ` +
    'documento en lugar de eliminarlo.',
};
