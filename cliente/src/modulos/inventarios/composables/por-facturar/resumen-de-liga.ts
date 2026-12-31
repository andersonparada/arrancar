import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ResultadoDeLiga } from '../../servicios/por-facturar.api';

/** Lo que va a pasar al ligar, con la diferencia entre lo recibido y lo facturado si la hay. */
export function resumenDeLiga({ renglones, ajuste }: ResultadoDeLiga): string {
  const partes = [`La factura cubre ${renglones.length === 1 ? 'una entrada' : `${renglones.length} entradas`}.`];
  const diferencias = [
    Number(ajuste.enBodega) !== 0 && `${formatearMonto(ajuste.enBodega)} cambian el costo de lo que sigue en bodega`,
    Number(ajuste.yaSalido) !== 0 && `${formatearMonto(ajuste.yaSalido)} van a lo que ya salió`,
  ].filter(Boolean);
  if (diferencias.length) partes.push(`Lo facturado no cuesta igual que lo anotado: ${diferencias.join(' y ')}.`);
  return partes.join(' ');
}
