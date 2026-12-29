import { fechaCorta } from './casos-uso/impresion/formato-de-impresion.js';
import type { AnulacionResueltaAMano } from './puertos/anulaciones-resueltas.js';

const NOMBRES_DE_MODULO: Record<string, string> = {
  bancos: 'Bancos',
  'caja-chica': 'Caja chica',
  'cuentas-por-liquidar': 'Cuentas por liquidar',
  'cuentas-por-pagar': 'Cuentas por pagar',
  cultivos: 'Cultivos',
  inventarios: 'Inventarios',
  'libro-de-compras': 'Libro de compras',
  multimoneda: 'Multimoneda',
  planilla: 'Planilla',
  produccion: 'Recetas y producción',
};

export const REVISE_LO_RESUELTO =
  'La apertura nueva ya puede traer este cambio. Revise la partida que hizo y anúlela si quedó repetida. Revise ' +
  'también las partidas manuales que haya hecho contra Apertura por regularizar.';

/** «Una anulación o corrección de Bancos del 05/03/2027», sin montos: pueden ser reservados. */
export const descripcionDeLaResuelta = ({ nombre, fecha }: AnulacionResueltaAMano): string =>
  `Anulación o corrección de ${NOMBRES_DE_MODULO[nombre.split('.')[0]!] ?? 'otro módulo'} del ${fechaCorta(fecha)}`;

export const avisoDeResueltas = (casos: readonly AnulacionResueltaAMano[]): string =>
  `${casos.map(descripcionDeLaResuelta).join('; ')}: se marcaron como resueltas a mano. ${REVISE_LO_RESUELTO}`;
