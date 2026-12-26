import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LadoDeLaReasignacion } from '../../../../core/contratos/planilla-retenciones.contratos.js';
import { ReasignacionDeRetencionQuitada, RetencionReasignada } from '../../../dominio/embargos/eventos-de-retencion.js';
import { PERMISO_PARA_VER_EMBARGOS, exigirReferenciaDeEmbargo } from '../../../dominio/referencia-de-embargo.js';
import type { AutorizacionDeEmbargo } from '../../puertos/puertos-de-embargos.js';
import type { LadoDelTraslado } from '../../puertos/puertos-de-liberaciones.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';

const ladoDelEvento = ({ clase, beneficiarioTerceroId, referencia }: LadoDelTraslado): LadoDeLaReasignacion => ({
  clase,
  beneficiarioTerceroId,
  reserva: { permiso: PERMISO_PARA_VER_EMBARGOS, referencia: exigirReferenciaDeEmbargo(referencia) },
});

/** El traslado que la autorización recién dada hace o deshace; en las demás, ninguno. */
async function trasladoDe(
  { autorizaciones }: DependenciasDeEmbargos,
  autorizada: AutorizacionDeEmbargo,
): Promise<{ id: string; quitado: boolean } | null> {
  if (autorizada.tipo === 'reasignar') return { id: autorizada.id, quitado: false };
  if (!autorizada.dejaSinEfectoAId) return null;
  const quitada = await autorizaciones.obtener(autorizada.dejaSinEfectoAId);
  return quitada?.tipo === 'reasignar' ? { id: quitada.id, quitado: true } : null;
}

/** Avisa a Contabilidad, dentro de la transacción y con la fecha de hoy. */
export async function publicarElTraslado(
  dependencias: DependenciasDeEmbargos,
  operador: Operador,
  autorizada: AutorizacionDeEmbargo,
): Promise<void> {
  const traslado = await trasladoDe(dependencias, autorizada);
  if (!traslado) return;
  const { montoCentavos, origen, destino } = await dependencias.liberaciones.datosDelTraslado(traslado.id);
  const datos = {
    empresaId: operador.empresaId,
    autorizacionId: traslado.id,
    fecha: await dependencias.reloj.hoy(operador),
    montoCentavos,
    origen: ladoDelEvento(origen),
    destino: ladoDelEvento(destino),
  };
  const evento = traslado.quitado ? new ReasignacionDeRetencionQuitada(datos) : new RetencionReasignada(datos);
  await dependencias.eventos.publicar([evento]);
}
