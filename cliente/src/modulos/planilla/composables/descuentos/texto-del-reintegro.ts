import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Abono } from '../../servicios/descuentos.tipos';

const POR_DONDE: Record<Abono['forma'], string> = {
  en_planilla: 'con la planilla',
  transferencia: 'por transferencia',
  cheque: 'con cheque',
  efectivo: 'en efectivo',
  deposito: 'por depósito',
  por_banco: 'por el banco',
};

export const textoDelReintegro = (reintegro: Abono): string => {
  const texto = `${formatearFecha(reintegro.fecha)} · ${formatearMonto(reintegro.monto)} · ${POR_DONDE[reintegro.forma]}`;
  if (reintegro.estado === 'por_pagar') return `${texto} · por pagar: es deuda de la empresa`;
  return reintegro.pendienteDePago ? `${texto} · pendiente: se paga con la próxima planilla` : texto;
};
