import type { Contrato } from '../../servicios/contratos.api';
import { nombreDeContrato } from './detalles-de-contrato';

const parcelasDe = (contrato: Contrato): string => contrato.parcelas.map(({ codigo }) => codigo).join(', ');

const quienEs = (contrato: Contrato): string => `${nombreDeContrato(contrato)} con ${contrato.contraparte}`;

/** Lo que pasa al terminar un contrato, para confirmar con la fecha y el motivo a la vista. */
export const resumenDeTerminacion = (contrato: Contrato): string =>
  `${quienEs(contrato)} (parcelas ${parcelasDe(contrato)}) dejará de regir en la fecha que indique. ` +
  (contrato.lado === 'otorgado' ? 'El uso «cedida a terceros» de sus parcelas se cierra ese día. ' : '') +
  'El contrato queda en el historial.';

/** Lo que pasa al anular un contrato registrado por error. */
export const resumenDeAnulacion = (contrato: Contrato): string =>
  `${quienEs(contrato)} se marcará como registrado por error: deja de contar como contrato y de generar avisos, ` +
  'pero queda en el historial con su motivo. Si el contrato sí existió y ya terminó, use «Terminar».';

/** La pregunta antes de eliminar un contrato vigente cargado por error. */
export const resumenDeEliminacion = (contrato: Contrato): string =>
  `¿Eliminar ${quienEs(contrato)} (parcelas ${parcelasDe(contrato)})? Se borra del sistema y no se puede deshacer. ` +
  'Si ya tiene movimientos, el sistema le dirá que lo anule en su lugar.';

/** Lo que se avisa a quien edita: qué no cambia. */
export const AVISO_DE_EDICION =
  'La localidad, la clase y el lado de un contrato no se cambian: si se equivocó en alguno, anule este contrato y registre otro.';
