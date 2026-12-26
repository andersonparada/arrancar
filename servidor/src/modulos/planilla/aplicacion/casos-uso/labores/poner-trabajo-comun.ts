import { auditarEdicion } from '../../auditar-edicion.js';
import { laborExistente, RECURSO_DE_LABORES, type DependenciasDeLabores } from './dependencias-de-labores.js';

/**
 * Las labores enlazadas que nadie dijo adónde van pasan a ser trabajo común del campo, con su rastro en la auditoría: lo
 * anotado sin siembra llega así a la bolsa y no al gasto. Un destino ya escogido se respeta. Devuelve cuántas cambió.
 */
export async function ponerTrabajoComun(
  dependencias: DependenciasDeLabores,
  enlazadas: ReadonlyArray<{ laborId: string }>,
): Promise<number> {
  const { labores, consultas, auditoria } = dependencias;
  const ids = new Set(enlazadas.map(({ laborId }) => laborId));
  const vacias = (await consultas.listar()).filter((l) => ids.has(l.id) && l.destinoDelCosto === null);
  for (const antes of vacias) {
    const labor = await laborExistente(dependencias, antes.id);
    labor.cambiarDatos({ ...labor.instantanea(), destinoDelCosto: 'comun_del_campo' });
    await labores.guardar(labor);
    const despues = await consultas.obtener(antes.id);
    await auditarEdicion(auditoria, { recurso: RECURSO_DE_LABORES, antes, despues });
  }
  return vacias.length;
}
