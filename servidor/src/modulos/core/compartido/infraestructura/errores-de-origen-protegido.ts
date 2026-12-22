import { ReglaDeNegocioInfringida } from '../dominio/errores.js';

/**
 * SQLSTATE con el que los disparadores que protegen el origen contable rechazan un cambio (CT-ORI): el mensaje es el
 * código del error y el detalle, cuando el rechazo es de un mes, `mm/aaaa`.
 */
export const PROTECCION_DEL_ORIGEN = 'AR011';

const SALIDA = 'Active el módulo Cultivos y anule primero la asignación, o pídalo al administrador de su cuenta.';

const MENSAJES: Readonly<Record<string, (mes: string) => string>> = {
  documento_con_asignaciones: () => `Este documento tiene un costo asignado a un cultivo. ${SALIDA}`,
  movimiento_con_asignaciones: () => `Este movimiento tiene un costo asignado a un cultivo. ${SALIDA}`,
  linea_con_asignaciones: () => `Esta línea tiene un costo asignado a un cultivo. ${SALIDA}`,
  mes_con_cargos_de_depreciacion_de_cultivos: (mes) =>
    `La depreciación de ${mes} tiene cargos vigentes en cultivos. Active el módulo Cultivos y anule primero esos ` +
    'cargos, o pídalo al administrador de su cuenta.',
  mes_en_la_apertura: (mes) =>
    `La depreciación de ${mes} ya está en la apertura de la contabilidad. Si hay una diferencia, el contador la ` +
    'corrige con una partida de ajuste en el período abierto.',
};

/** Un disparador de la base rechazó anular, cambiar o reabrir algo de lo que depende otro dato. No trae montos. */
export class OrigenProtegido extends ReglaDeNegocioInfringida {
  readonly codigo: string;

  constructor(codigo: string, mes = '') {
    const mensaje = Object.hasOwn(MENSAJES, codigo) ? MENSAJES[codigo] : undefined;
    super(mensaje ? mensaje(mes) : 'Otro dato del sistema depende de este y no se puede cambiar.');
    this.codigo = mensaje ? codigo : 'origen_protegido';
  }
}

const mensajeAlEliminar = (documento: string, pronombre: string): string =>
  `${documento} tiene costos asignados a cultivos, aunque estén anulados, y no se puede eliminar. Si la asignación ` +
  'sigue vigente, anúlela primero en Cultivos (si el módulo está apagado, pida activarlo al administrador de su ' +
  `cuenta). Después, anule ${pronombre} en lugar de eliminarlo.`;

/** La llave no distingue si la asignación está vigente: el texto cubre los dos casos. */
export const MENSAJES_DE_LLAVE_DE_ORIGEN_PROTEGIDO: Readonly<Record<string, string>> = {
  asignaciones_linea_fk: mensajeAlEliminar('El documento', 'el documento'),
  asignaciones_movimiento_fk: mensajeAlEliminar('El movimiento', 'el movimiento'),
};
