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

/** Con `conElFiniquito` (quien ya no trabaja y aún no lo cobra), lo pendiente no espera una planilla común. */
export const textoDelReintegro = (reintegro: Abono, conElFiniquito = false): string => {
  const texto = `${formatearFecha(reintegro.fecha)} · ${formatearMonto(reintegro.monto)} · ${POR_DONDE[reintegro.forma]}`;
  if (reintegro.estado === 'por_pagar') return `${texto} · por pagar: es deuda de la empresa`;
  if (!reintegro.pendienteDePago) return texto;
  const donde = conElFiniquito ? 'en el finiquito o en una planilla complementaria' : 'con la próxima planilla';
  return `${texto} · pendiente: se paga ${donde}`;
};
