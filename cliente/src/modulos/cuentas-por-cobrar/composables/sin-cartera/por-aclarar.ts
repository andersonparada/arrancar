import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { GrupoPorAclarar, SinAclarar } from '../../servicios/tipos-de-sin-cartera';

export const NADA_POR_ACLARAR: SinAclarar = {
  facturas: { cantidad: 0, monto: '0.00' },
  notasDeDebito: { cantidad: 0, monto: '0.00' },
  notasDeCredito: { cantidad: 0, monto: '0.00' },
  notasDeAbono: { cantidad: 0, monto: '0.00' },
  consumidorFinal: { cantidad: 0, monto: '0.00' },
  notasAConsumidorFinal: { cantidad: 0, monto: '0.00' },
  contadoConRetencion: { cantidad: 0, monto: '0.00' },
  contadoAnulados: { cantidad: 0, monto: '0.00' },
};

type Frase = (cuantos: string, cantidad: number, monto: string) => string;

const NO_SE_SABE = 'Arrancar no sabe si se deben: mientras no se aclare, no salen aquí ni en el estado de cuenta.';

/** Lo que carga «se cobró»; lo que abona «se liquidó». */
const comoSe =
  (unoSolo: string, varios: string): Frase =>
  (cuantos, n, monto) =>
    `Hay ${cuantos} por ${monto} que no ${n === 1 ? `dice cómo se ${unoSolo}` : `dicen cómo se ${varios}`}.`;
const COMO_SE_COBRO = comoSe('cobró', 'cobraron');
const COMO_SE_LIQUIDO = comoSe('liquidó', 'liquidaron');

const ALARMAS: [keyof SinAclarar, string, string, Frase][] = [
  ['facturas', 'factura', 'facturas', COMO_SE_COBRO],
  ['notasDeDebito', 'nota de débito', 'notas de débito', COMO_SE_COBRO],
  ['notasDeCredito', 'nota de crédito', 'notas de crédito', COMO_SE_LIQUIDO],
  ['notasDeAbono', 'nota de abono', 'notas de abono', COMO_SE_LIQUIDO],
  [
    'contadoConRetencion',
    'factura de contado',
    'facturas de contado',
    (cuantos, _n, monto) => `Hay ${cuantos} con ${monto} de una retención anulada o rebajada.`,
  ],
  [
    'contadoAnulados',
    'documento de contado anulado',
    'documentos de contado anulados',
    (cuantos, _n, monto) => `Hay ${cuantos} por ${monto} sin decir si el dinero se devolvió.`,
  ],
];

const cuantosDe = ({ cantidad }: GrupoPorAclarar, uno: string, varios: string): string =>
  `${cantidad} ${cantidad === 1 ? uno : varios}`;

/** Una frase por grupo con documentos; vacío si no hay nada que aclarar. */
export function alarmasPorAclarar(resumen: SinAclarar): string[] {
  return ALARMAS.filter(([grupo]) => resumen[grupo].cantidad > 0).map(([grupo, uno, varios, frase]) => {
    const { cantidad, monto } = resumen[grupo];
    return frase(cuantosDe(resumen[grupo], uno, varios), cantidad, formatearMonto(monto));
  });
}

/** Lo que se cierra diciendo junto a las alarmas. */
export const CONSECUENCIA_DE_NO_ACLARAR = NO_SE_SABE;

/** Las notas que rebajan ventas a consumidor final; `ventas` son las que ya se nombraron antes. */
function parteDeNotas(notas: GrupoPorAclarar, ventas: number): string {
  const verbo = notas.cantidad === 1 ? 'rebaja' : 'rebajan';
  const aQue = ventas === 0 ? `${verbo} ventas a consumidor final` : `${ventas === 1 ? 'lo' : 'los'} ${verbo}`;
  return `${cuantosDe(notas, 'nota', 'notas')} que ${aQue} por ${formatearMonto(notas.monto)}`;
}

/** El consumidor final se informa aparte y sin alarma: sus ventas y, sin sumarlas, las notas que las rebajan. */
export function notaDeConsumidorFinal({ consumidorFinal, notasAConsumidorFinal }: SinAclarar): string | null {
  const partes: string[] = [];
  const { cantidad, monto } = consumidorFinal;
  if (cantidad > 0) {
    const documentos = cuantosDe(consumidorFinal, 'documento de venta', 'documentos de venta');
    const van = cantidad === 1 ? 'va' : 'van';
    partes.push(`${documentos} a consumidor final por ${formatearMonto(monto)} que no ${van} a la cartera`);
  }
  if (notasAConsumidorFinal.cantidad > 0) partes.push(parteDeNotas(notasAConsumidorFinal, cantidad));
  return partes.length ? `Además hay ${partes.join(', y ')}.` : null;
}
