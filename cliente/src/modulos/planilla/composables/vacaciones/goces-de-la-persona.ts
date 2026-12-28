import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Novedad } from '../../servicios/novedades.api';
import { dias } from './textos-del-goce';

export interface GoceDeLaLista {
  id: string;
  fechas: string;
  detalle: string;
  /** Ya lo tomó una planilla: se corrige desde ella. */
  enPlanilla: boolean;
}

const PAGOS = {
  planilla: 'se pagan aparte',
  con_su_sueldo: 'con su sueldo',
  ya_pagado: 'ya pagadas',
} as const;

/** El último de `dias` días calendario contados desde `primero`. */
export const ultimoDiaDelGoce = (primero: string, dias: number): string =>
  new Date(Date.parse(`${primero}T00:00:00Z`) + (dias - 1) * 86_400_000).toISOString().slice(0, 10);

function detalleDe({ diasHabiles, pagoDeVacaciones, planillaId }: Novedad): string {
  const tomados = diasHabiles ? `${dias(diasHabiles)} de trabajo` : '';
  const pago = pagoDeVacaciones ? PAGOS[pagoDeVacaciones] : '';
  const planilla = planillaId ? 'ya están en una planilla' : '';
  return [tomados, pago, planilla].filter(Boolean).join(' · ');
}

/** Las vacaciones de la persona, de la más reciente a la más antigua. */
export const gocesDeLaLista = (novedades: Novedad[]): GoceDeLaLista[] =>
  novedades
    .filter((n) => n.motivoDeAusencia === 'vacaciones' && n.estado === 'vigente')
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map((n) => ({
      id: n.id,
      fechas: `${formatearFecha(n.fecha)} al ${formatearFecha(ultimoDiaDelGoce(n.fecha, Number(n.cantidad ?? 1)))}`,
      detalle: detalleDe(n),
      enPlanilla: n.planillaId !== null,
    }));
