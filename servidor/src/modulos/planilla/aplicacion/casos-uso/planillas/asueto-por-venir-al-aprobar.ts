import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  AsuetoPorVenirEnLaPlanilla,
  MotivoDeAsuetoPorVenirRequerido,
} from '../../../dominio/errores-de-asuetos-de-la-planilla.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { PropiedadesDePlanilla } from '../../../dominio/planilla.js';
import type { SolicitudDeAprobacionDto } from '../../dto/recibo.dto.js';
import type { PoliticaDeAprobacionLeida } from '../../puertos/puertos-de-calculo.js';
import type { DependenciasDeCalculo } from './dependencias-de-calculo.js';
import { RECURSO_DE_PLANILLAS } from './dependencias-de-planillas.js';

interface AprobacionConAsueto {
  planilla: Readonly<PropiedadesDePlanilla>;
  politica: PoliticaDeAprobacionLeida;
  solicitud: SolicitudDeAprobacionDto;
}

/**
 * Con un asueto pagado que todavía no llega, la empresa avisa (de fábrica), pide un motivo o no deja aprobar. Las fechas,
 * las personas y el motivo quedan en la auditoría.
 * @throws AsuetoPorVenirEnLaPlanilla o MotivoDeAsuetoPorVenirRequerido
 */
export async function exigirAsuetoPorVenir(
  { asuetos, reloj, auditoria }: Pick<DependenciasDeCalculo, 'asuetos' | 'reloj' | 'auditoria'>,
  operador: Operador,
  { planilla, politica, solicitud }: AprobacionConAsueto,
): Promise<void> {
  const porVenir = await asuetos.porVenir(planilla.id.valor, await reloj.hoy(operador));
  if (porVenir.length === 0) return;
  const fechas = porVenir.map(({ fecha }) => fecha);
  if (politica.asuetoPorVenir === 'impedir') throw new AsuetoPorVenirEnLaPlanilla(fechas);
  const motivo = motivoValido(solicitud.motivoAsuetoPorVenir);
  if (motivo === null && politica.asuetoPorVenir === 'pedir_motivo') throw new MotivoDeAsuetoPorVenirRequerido(fechas);
  await auditoria.registrar({
    recurso: RECURSO_DE_PLANILLAS,
    registroId: planilla.id.valor,
    accion: 'confirmar',
    anterior: { asuetosPorVenir: porVenir, motivo },
  });
}
