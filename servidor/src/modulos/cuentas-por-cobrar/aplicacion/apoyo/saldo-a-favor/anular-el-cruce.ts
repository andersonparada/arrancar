import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { RepositorioDeCruces } from '../../puertos/puertos-de-saldo-a-favor.js';
import { RECURSO_DE_CRUCES } from './dependencias-de-saldo-a-favor.js';

/** Anula un cruce vigente y deja en la auditoría cómo estaba; si ya no lo estaba no hace nada. */
export async function anularElCruce(
  piezas: { cruces: RepositorioDeCruces; auditoria: Auditoria },
  operador: Operador,
  { cruceId, motivo }: { cruceId: string; motivo: string },
): Promise<void> {
  const cruce = await piezas.cruces.buscar(cruceId);
  if (cruce?.estado !== 'vigente') return;
  const { montoCentavos, ...datos } = cruce;
  await piezas.auditoria.registrar({
    recurso: RECURSO_DE_CRUCES,
    registroId: cruce.id,
    accion: 'anular',
    anterior: { ...datos, monto: deCentavos(montoCentavos) },
    motivo,
  });
  await piezas.cruces.anular(cruce.id, { anuladoPor: operador.usuarioId, motivo });
}
