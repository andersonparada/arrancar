import { formatearFecha } from '@/modulos/core/utilidades/formato';

export const lineaDelPeriodo = ({ desde, hasta }: { desde: string; hasta: string }): string =>
  `Del ${formatearFecha(desde)} al ${formatearFecha(hasta)}`;
