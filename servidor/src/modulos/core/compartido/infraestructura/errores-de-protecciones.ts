import { ReglaDeNegocioInfringida } from '../dominio/errores.js';
import { LLAVES_DE_COMPRAS, PROTECCIONES_DE_COMPRAS } from './errores-de-compras.js';
import { PROTECCIONES_DE_EMBARGOS } from './errores-de-embargos.js';
import { LLAVES_DE_DIAS, PROTECCIONES_DE_DIAS } from './errores-de-dias.js';
import { LLAVES_DE_LABORES, PROTECCIONES_DE_LABORES } from './errores-de-labores.js';
import { LLAVES_DE_CUADRILLAS, PROTECCIONES_DE_CUADRILLAS } from './errores-de-cuadrillas.js';
import {
  EXCLUSIONES_DE_PRESUPUESTOS,
  LLAVES_DE_PRESUPUESTOS,
  PROTECCIONES_DE_PRESUPUESTOS,
} from './errores-de-presupuestos.js';

/** SQLSTATE con el que los disparadores de protección de Planilla rechazan un cambio; el mensaje es el código del error. */
export const PROTECCION_DE_PLANILLA = 'AR010';

const MENSAJES_DE_PROTECCION: Readonly<Record<string, string>> = {
  ...PROTECCIONES_DE_COMPRAS,
  ...PROTECCIONES_DE_CUADRILLAS,
  ...PROTECCIONES_DE_DIAS,
  ...PROTECCIONES_DE_EMBARGOS,
  ...PROTECCIONES_DE_LABORES,
  ...PROTECCIONES_DE_PRESUPUESTOS,
  planilla_no_editable: 'La planilla ya está aprobada, pagada o anulada y sus recibos no se pueden cambiar.',
  interviniente_no_puede_aprobar:
    'Usted calculó esta planilla, o registró o cambió algo que cuenta en ella: debe aprobarla otra persona. Si usted es el dueño y la lleva solo, pida a soporte que lo permita; quedará anotado en la planilla.',
  condicion_con_recibos: 'La condición ya tiene recibos: cree otra desde una fecha nueva.',
  relacion_con_recibos: 'La relación laboral ya tiene recibos: su fecha de ingreso no se puede cambiar.',
  relacion_con_finiquito:
    'La relación laboral ya tiene un finiquito vigente: anule la planilla del finiquito antes de cambiar sus fechas, su causa o su antigüedad.',
  descuento_con_aplicaciones:
    'El descuento ya se aplicó en planillas aprobadas: no se puede editar ni anular, solo terminar.',
  fecha_en_vacaciones:
    'Esa persona está de vacaciones en esa fecha: no se le anota trabajo ni otra ausencia. Si el goce está mal, anúlelo primero.',
  goce_tras_finiquito: 'El finiquito aprobado de esa relación ya pagó sus vacaciones: anule primero el finiquito.',
  goce_con_finiquito: 'Un finiquito aprobado ya restó ese goce: anule primero el finiquito.',
  novedad_tomada: 'La novedad ya la usa una planilla aprobada o pagada y no se puede cambiar.',
  monto_de_pago_no_cuadra: 'El monto del pago no coincide con el neto de sus recibos.',
  recibo_no_pagable: 'El recibo no se puede pagar: su planilla no está aprobada o el recibo ya no vale.',
  retiro_excedido: 'Lo repartido del retiro no puede pasar de lo retirado.',
  entrega_no_se_revierte:
    'La entrega del efectivo ya se marcó. Solo se deshace con «Deshacer entrega» y con el retiro todavía abierto.',
  entrega_quitada_no_cambia: 'Este anticipo ya se quitó del retiro y esa entrega no cambia.',
  entrega_sin_asignar: 'El anticipo no está asignado a un retiro: asígnelo antes de marcar su entrega.',
  entrega_nace_vigente: 'Una entrega nueva se asigna sin quitar.',
  anticipo_con_abonos: 'El anticipo tiene abonos: anúlelos antes.',
  anticipo_con_condonacion: 'El anticipo tiene una condonación vigente: anúlela antes.',
  condonacion_anulada_sin_reabrir: 'Al anular la condonación, el descuento tiene que volver a quedar como estaba.',
  condonacion_anulada_con_novedades:
    'No se puede anular la condonación mientras la planilla todavía tenga el ingreso de lo perdonado.',
  condonacion_nace_vigente: 'Una condonación nueva se registra vigente.',
  pago_del_reintegro_fijo: 'Los datos del pago de un reintegro no se cambian: anúlelo y registre otro.',
  reintegro_sin_pago: 'El reintegro no puede quedar pagado sin los datos de su pago.',
  causa_del_cierre_fija: 'Por qué y cuándo se cerró un descuento no se cambia.',
  descuento_cerrado_no_se_reabre: 'Un descuento terminado o anulado no se vuelve a abrir.',
  causa_del_cierre_sin_abono: 'El cierre por abono necesita el abono que lo cerró.',
  pago_anulado_con_recibos_vigentes:
    'Un pago anulado no puede conservar recibos vigentes: anúlelo viendo todos los recibos del pago.',
  pago_anulado_no_cambia: 'El pago ya está anulado y sus recibos no cambian.',
  abono_de_descuento_no_condonable: 'Solo se abona a un anticipo o a una deuda con el patrono que sigue vigente.',
  abono_de_descuento_cerrado:
    'Este descuento ya se cerró; anular el abono aumentaría lo perdonado sin registrarlo. Corríjalo por su camino o consulte a su contador.',
  monto_total_menor_que_lo_cobrado:
    'Lo ya cobrado supera el monto nuevo; anule primero el abono que sobra o registre un reintegro.',
  abono_o_reintegro_anulado: 'El abono o el reintegro ya está anulado y no vuelve a valer.',
  condonacion_tomada:
    'Una planilla aprobada ya tomó lo condonado: anule primero esa planilla si procede; si no, consulte a su contador.',
  condonacion_con_finiquito: 'La relación laboral ya tiene un finiquito aprobado: la condonación no se anula.',
  condonacion_con_otra_posterior: 'Hay una condonación posterior de este descuento: anule primero la más reciente.',
  condonacion_anulada_no_cambia: 'La condonación ya está anulada y no cambia.',
  reintegro_por_pagar: 'Hay un reintegro por pagar de este descuento: páguelo o anúlelo primero.',
  reintegro_pagado_no_vuelve: 'El reintegro ya se pagó y no vuelve a quedar por pagar.',
  retiro_no_abierto: 'El retiro ya no está abierto.',
  retiro_con_pagos: 'El retiro tiene entregas y no se puede anular.',
  retiro_con_entregas_pendientes: 'Faltan entregas por marcar en este retiro.',
  anticipo_sin_entrega: 'Falta la constancia de entrega del efectivo.',
  entrega_no_cuadra_con_el_anticipo:
    'El anticipo no cuadra con lo que se entregó o se asignó al retiro: quítelo del retiro o registre otro anticipo.',
};

/** Un disparador de la base rechazó un cambio que tocaba algo ya aprobado o ya usado. */
export class CambioProtegido extends ReglaDeNegocioInfringida {
  readonly codigo: string;

  constructor(codigo: string) {
    super(MENSAJES_DE_PROTECCION[codigo] ?? 'Ese dato ya se usó y no se puede cambiar.');
    this.codigo = MENSAJES_DE_PROTECCION[codigo] ? codigo : 'cambio_protegido';
  }
}

/** Llaves foráneas de planillas, recibos y novedades: lo que ya se usó no se elimina. */
export const MENSAJES_DE_LLAVE_DE_PLANILLA: Readonly<Record<string, string>> = {
  ...LLAVES_DE_COMPRAS,
  ...LLAVES_DE_CUADRILLAS,
  ...LLAVES_DE_PRESUPUESTOS,
  ...LLAVES_DE_DIAS,
  ...LLAVES_DE_LABORES,
  recibos_trabajador_fk: 'El trabajador ya tiene recibos y no se puede eliminar: termine su relación laboral.',
  recibos_relacion_fk: 'La relación laboral ya tiene recibos y no se puede eliminar.',
  recibos_condicion_fk: 'La condición ya tiene recibos: cree otra desde una fecha nueva.',
  recibos_grupo_fk: 'El grupo de pago ya tiene recibos: inactívelo en lugar de eliminarlo.',
  recibos_localidad_fk: 'La localidad ya tiene recibos de planilla y no se puede eliminar.',
  recibos_departamento_fk: 'El departamento ya tiene recibos de planilla: inactívelo en lugar de eliminarlo.',
  planillas_grupo_fk: 'El grupo de pago ya tiene planillas: inactívelo en lugar de eliminarlo.',
  planillas_localidad_fk: 'La localidad ya tiene planillas y no se puede eliminar.',
  novedades_trabajador_fk: 'El trabajador ya tiene novedades y no se puede eliminar: anúlelas o termine su relación.',
  novedades_concepto_fk: 'Alguna novedad de la planilla usa este concepto: inactívelo en lugar de eliminarlo.',
  novedades_grupo_fk: 'El grupo de pago ya tiene novedades: inactívelo en lugar de eliminarlo.',
  novedades_localidad_fk: 'La localidad ya tiene novedades de planilla y no se puede eliminar.',
  descuentos_trabajador_fk: 'El trabajador tiene descuentos programados: anúlelos o termínelos antes.',
  descuentos_concepto_fk: 'Algún descuento programado usa este concepto: inactívelo en lugar de eliminarlo.',
  descuentos_grupo_fk: 'El grupo de pago ya tiene descuentos: inactívelo en lugar de eliminarlo.',
  descuentos_localidad_fk: 'La localidad ya tiene descuentos de planilla y no se puede eliminar.',
  lineas_de_recibo_descuento_fk: 'Algún recibo ya descontó este descuento programado.',
  lineas_de_recibo_concepto_fk: 'Algún recibo ya pagó este concepto: inactívelo en lugar de eliminarlo.',
  costos_de_recibo_destino_fk: 'La localidad ya recibe costos de planilla y no se puede eliminar.',
  costos_de_recibo_departamento_fk: 'El departamento ya recibe costos de planilla: inactívelo en lugar de eliminarlo.',
};

/** Rangos de planillas y recibos que no pueden cruzarse. */
export const MENSAJES_DE_EXCLUSION_DE_PLANILLA: Readonly<Record<string, string>> = {
  ...EXCLUSIONES_DE_PRESUPUESTOS,
  planillas_sin_traslape: 'Ya hay una planilla ordinaria de ese grupo con un período que se cruza con el indicado.',
  recibos_sin_traslape: 'Esa persona ya está en otra planilla ordinaria del grupo con un período que se cruza.',
};
