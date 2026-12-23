import { mesEnLetras, nombreDelMes, primerDiaDelMes } from '../fechas-del-libro.js';
import type { MesesPosibles } from './periodo-de-aplicacion.js';
import type { RetencionRecibida } from './retencion-recibida.js';

export const AVISO_DE_LOS_MESES_SIGUIENTES =
  'Si cambia lo que pasa al mes siguiente, rectifique también los meses que siguen.';
export const AVISO_DE_LA_DECLARACION_SUGERIDA =
  'Si la declaración que le sugiere la SAT trae esta retención en otro mes, quítela de ahí: no la reste dos veces.';

/** El mes del destino está declarado y el control apagado: se puede rectificar. */
export const avisosDeRectificacion = (periodo: string): string[] => [
  `${capitalizado(mesEnLetras(periodo))} ya está declarado: presente la rectificación en la SAT y declare otra vez ese mes aquí.`,
  AVISO_DE_LOS_MESES_SIGUIENTES,
];

const capitalizado = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1);

/** El mismo aviso que da la cartera (CXC-6) al informar la retención de un saldo inicial; los módulos no se importan. */
const avisoDeSaldoInicial = (fecha: string): string =>
  `Esta retención es de un documento de ${fecha.slice(5, 7)}/${fecha.slice(0, 4)}, anterior a la fecha de inicio. Antes de restarla en otro mes, confirme con su contador que no se acreditó ya.`;

type RetencionPorAvisar = Pick<RetencionRecibida, 'origen' | 'fechaDelDocumento'>;
type MesesDeLaConstancia = Pick<MesesPosibles, 'deLaFactura' | 'deLaConstancia'>;

/** Lo que solo se puede decir sabiendo la fecha de la constancia. */
function avisosDeLaConstancia(meses: MesesPosibles | MesesDeLaConstancia, periodo: string): string[] {
  if (periodo === meses.deLaConstancia) return [];
  if (periodo === meses.deLaFactura) return [AVISO_DE_LA_DECLARACION_SUGERIDA];
  return [
    AVISO_DE_LA_DECLARACION_SUGERIDA,
    `${capitalizado(nombreDelMes(periodo))} no es el mes de la factura ni el de la constancia. Confírmelo con su contador.`,
  ];
}

/**
 * Lo que hay que saber de una retención de IVA que queda en `periodo`; nada de esto bloquea. Sin constancia (`null`),
 * solo lo del saldo inicial.
 */
export function avisosDelMes(
  retencion: RetencionPorAvisar,
  meses: MesesDeLaConstancia | null,
  periodo: string,
): string[] {
  const avisos = meses ? avisosDeLaConstancia(meses, periodo) : [];
  const { origen, fechaDelDocumento } = retencion;
  if (origen === 'saldo_inicial' && fechaDelDocumento && periodo !== primerDiaDelMes(fechaDelDocumento)) {
    avisos.push(avisoDeSaldoInicial(fechaDelDocumento));
  }
  return avisos;
}
