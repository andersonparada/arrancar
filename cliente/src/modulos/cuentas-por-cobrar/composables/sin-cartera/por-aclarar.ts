import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { GrupoPorAclarar, SinAclarar } from '../../servicios/tipos-de-sin-cartera';

export const NADA_POR_ACLARAR: SinAclarar = {
  facturas: { cantidad: 0, monto: '0.00' },
  notasDeCredito: { cantidad: 0, monto: '0.00' },
  consumidorFinal: { cantidad: 0, monto: '0.00' },
  contadoConRetencion: { cantidad: 0, monto: '0.00' },
  contadoAnulados: { cantidad: 0, monto: '0.00' },
};

type Frase = (cuantos: string, cantidad: number, monto: string) => string;

const NO_SE_SABE = 'Arrancar no sabe si se deben: mientras no se aclare, no salen aquí ni en el estado de cuenta.';

const ALARMAS: [keyof SinAclarar, string, string, Frase][] = [
  [
    'facturas',
    'factura',
    'facturas',
    (cuantos, n, monto) =>
      `Hay ${cuantos} por ${monto} que no ${n === 1 ? 'dice cómo se cobró' : 'dicen cómo se cobraron'}.`,
  ],
  [
    'notasDeCredito',
    'nota de crédito',
    'notas de crédito',
    (cuantos, n, monto) => `Hay ${cuantos} por ${monto} que no ${n === 1 ? 'dice' : 'dicen'} cómo se liquidó.`,
  ],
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

/** El consumidor final se informa aparte y sin alarma. */
export function notaDeConsumidorFinal({ consumidorFinal }: SinAclarar): string | null {
  if (consumidorFinal.cantidad === 0) return null;
  const ventas = cuantosDe(consumidorFinal, 'venta', 'ventas');
  return `Además hay ${ventas} a consumidor final por ${formatearMonto(consumidorFinal.monto)} que no van a la cartera.`;
}
