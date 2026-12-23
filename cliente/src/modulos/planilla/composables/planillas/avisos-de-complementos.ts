import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AvisoDeRecibo } from '../../servicios/planillas.tipos';

type Aviso = Pick<AvisoDeRecibo, 'monto'> & { detalle?: string | null };

const CODIGOS = new Set(['complemento_ya_pagado', 'sin_minimo_para_la_fecha']);

/** El texto de los avisos de los complementos al salario, con su día (`detalle`) y, para quien ve montos, la cifra. */
export function textoDeComplemento(codigo: string, { detalle, monto }: Aviso): string | null {
  if (!detalle || !CODIGOS.has(codigo)) return null;
  const fecha = formatearFecha(detalle);
  if (codigo === 'sin_minimo_para_la_fecha') {
    return `No hay salario mínimo cargado para el ${fecha}, así que ese día no se completó. Avise a soporte y vuelva a calcular.`;
  }
  const cifra = monto === undefined ? 'un complemento' : `${formatearMonto(monto)} de complemento`;
  return `El ${fecha} ya se había pagado ${cifra}. No se descuenta.`;
}
