import type { AccionAAutorizar } from '../servicios/autorizaciones.api';
import type { AccionAutorizable } from '../servicios/tipos-de-caja';

/** Lo que se pide en la caja o en el mostrador, más el turno que acepta su responsable. */
export type AccionQueSeAutoriza = AccionAutorizable | AccionAAutorizar | 'aceptar_turno';

/**
 * Las acciones que siempre autoriza otra persona, aunque quien pide sea el único con el permiso. Es la copia de
 * `soloOtraPersona` del servidor (`dominio/acciones-autorizables.ts`): una prueba las compara.
 */
const SOLO_DE_OTRA_PERSONA: readonly AccionQueSeAutoriza[] = [
  'vender_lote_vencido',
  'devolver_saldo_directo',
  'devolver_con_aprobacion',
  'aceptar_turno',
  'aceptar_devolucion',
  'cerrar_sin_factura',
];

/** Si se puede decir «si usted es la única persona con ese permiso, escriba los suyos». */
export const puedeSerUsted = (accion: AccionQueSeAutoriza): boolean => !SOLO_DE_OTRA_PERSONA.includes(accion);
