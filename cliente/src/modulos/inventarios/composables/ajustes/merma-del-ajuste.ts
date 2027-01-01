import { formatearCantidadDeInventario, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Ajuste, CalculoDeMerma, LineaDeAjuste } from '../../servicios/ajustes.api';

const MOTIVOS: Record<NonNullable<CalculoDeMerma['sinMermaPor']>, string> = {
  sin_conteo_anterior: 'No se separó merma: no hay un conteo anterior de este artículo con qué comparar.',
  falta_dictamen: 'No se separó merma: falta un dictamen vigente.',
  ajuste_pendiente: 'No se separó merma: hay otro ajuste por aprobar con faltante de este artículo.',
  sin_ventas: 'No se separó merma: no hubo ventas desde el conteo anterior.',
};

/** Con qué se separó la merma de un artículo, en una o dos frases. */
export function explicacionDeMerma(calculo: CalculoDeMerma): string[] {
  const cantidad = (valor: string) => formatearCantidadDeInventario(valor, calculo.unidadNombre);
  if (calculo.sinMermaPor) return [MOTIVOS[calculo.sinMermaPor]];
  const { conteoAnterior: anterior } = calculo;
  const desde = anterior ? ` desde el conteo n.º ${anterior.numero} del ${formatearFecha(anterior.fecha)}` : '';
  return [
    `Vendido${desde}: ${cantidad(calculo.vendido)}. Faltó: ${cantidad(calculo.falto)}.`,
    `Se permite hasta ${cantidad(calculo.tope)} de merma (${Number(calculo.porcentaje)} % de lo vendido).`,
  ];
}

/** La insignia de una línea de merma sobre su IVA; nula si no hay nada que decir. */
export function insigniaDeMerma(
  linea: Pick<LineaDeAjuste, 'ivaPorConfirmar' | 'conSoporte'>,
  estado: Ajuste['estado'],
): { texto: string; tono: 'campo' | 'trigo' } | null {
  if (!linea.ivaPorConfirmar || estado === 'anulado') return null;
  return linea.conSoporte
    ? { texto: 'IVA: con acta', tono: 'campo' }
    : { texto: 'IVA por confirmar con su contador', tono: 'trigo' };
}
