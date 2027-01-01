import { formatearCantidadDeInventario, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Ajuste, CalculoDeMerma, LineaDeAjuste } from '../../servicios/ajustes.api';

type Motivo = NonNullable<CalculoDeMerma['sinMermaPor']>;

const MOTIVOS: Record<Exclude<Motivo, 'margen_vencido'>, string> = {
  sin_conteo_anterior: 'No se separó merma: no hay un conteo anterior de este artículo con qué comparar.',
  falta_dictamen: 'No se separó merma: falta un dictamen vigente.',
  margen_anulado: 'No se separó merma: el porcentaje de este artículo se anuló y no hay otro vigente.',
  ajuste_pendiente: 'No se separó merma: hay otro ajuste por aprobar con faltante de este artículo.',
  sin_ventas: 'No se separó merma: no hubo ventas desde el conteo anterior.',
};

function motivoEnTexto(motivo: Motivo, { respaldo, valeHasta }: CalculoDeMerma): string {
  if (motivo !== 'margen_vencido') return MOTIVOS[motivo];
  const que = respaldo === 'dictamen' ? 'el dictamen' : 'el porcentaje de control';
  return `No se separó merma: ${que} venció el ${formatearFecha(valeHasta)}.`;
}

/** ¿El ajuste tiene algo de este artículo separado como merma? */
export const separoMerma = (lineas: readonly Pick<LineaDeAjuste, 'articuloId' | 'causa'>[], articuloId?: string) =>
  lineas.some((linea) => linea.causa === 'merma_normal' && (!articuloId || linea.articuloId === articuloId));

/** Con qué se separó la merma de un artículo, o por qué no se separó, en una o dos frases. */
export function explicacionDeMerma(calculo: CalculoDeMerma, separada: boolean): string[] {
  const cantidad = (valor: string) => formatearCantidadDeInventario(valor, calculo.unidadNombre);
  if (calculo.sinMermaPor) return [motivoEnTexto(calculo.sinMermaPor, calculo)];
  const { conteoAnterior: anterior } = calculo;
  const desde = anterior ? ` desde el conteo n.º ${anterior.numero} del ${formatearFecha(anterior.fecha)}` : '';
  const movido = `Vendido${desde}: ${cantidad(calculo.vendido)}. Faltó: ${cantidad(calculo.falto)}.`;
  if (!separada) return [movido, 'No se separó merma de este artículo.'];
  const porcentaje = Number(calculo.porcentaje);
  return [movido, `Se permite hasta ${cantidad(calculo.tope)} de merma (${porcentaje} % de lo vendido).`];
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
