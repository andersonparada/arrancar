import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { ContratoQueCubre } from '../../servicios/contratos.api';
import { nombreDeContrato } from './detalles-de-contrato';
import { textoDeQuienManda } from './lotes-cubiertos';

const VERBOS: Record<ContratoQueCubre['situacion'], string> = {
  rige: 'Lo cubre',
  por_empezar: 'Lo cubrirá',
  vencido: 'Lo cubría',
};

/** «Lo cubre el contrato 12-2026 de El Rosario». */
export function tituloDeCobertura({ contrato, terrenoNombre, situacion }: ContratoQueCubre): string {
  const nombre = nombreDeContrato(contrato).replace('Contrato', 'contrato');
  return `${VERBOS[situacion]} el ${nombre} de ${terrenoNombre}`;
}

/** Lo que hay que saber antes de registrar otro contrato sobre la división. */
export function notaDeCobertura({ contrato, situacion, mandaOtro }: ContratoQueCubre): string {
  if (mandaOtro) return `${textoDeQuienManda(mandaOtro)} en esta parcela, no este.`;
  if (situacion === 'por_empezar') return `Empieza el ${formatearFecha(contrato.fechaDeInicio)}.`;
  if (situacion === 'vencido') return 'Se le venció el plazo: renuévelo o termínelo desde su ficha.';
  return 'Ya entra en este contrato: registre otro solo si esta parcela se arrendó aparte.';
}
