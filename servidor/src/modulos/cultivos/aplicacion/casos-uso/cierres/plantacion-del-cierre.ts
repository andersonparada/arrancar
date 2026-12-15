import type { Ciclo } from '../../../dominio/ciclo.js';
import { plantacionExistente } from '../plantaciones/dependencias-de-plantaciones.js';
import type { DependenciasDeCierres } from './dependencias-de-cierres.js';

const CAUSA_DE_LA_PERDIDA = 'Pérdida total en formación (cierre del ciclo de formación)';

/** La plantación de un ciclo de formación; nula si el ciclo es de otra clase. */
function plantacionDe(ciclo: Ciclo): string | null {
  const { clase, plantacionId } = ciclo.instantanea();
  return clase === 'formacion' ? plantacionId : null;
}

/**
 * Al cerrar un ciclo de formación con pérdida total, la plantación pasa al estado final `perdida` en la fecha del cierre
 * y su parcela queda libre. Deja la plantación como estaba en la auditoría.
 */
export async function perderLaPlantacion(
  dependencias: DependenciasDeCierres,
  entrada: { ciclo: Ciclo; fecha: string },
): Promise<void> {
  const plantacionId = plantacionDe(entrada.ciclo);
  if (plantacionId === null) return;
  const plantacion = await plantacionExistente(dependencias.plantaciones, plantacionId);
  const anterior = plantacion.instantanea();
  plantacion.perderPorCompleto({ fecha: entrada.fecha, causa: CAUSA_DE_LA_PERDIDA });
  await dependencias.plantaciones.guardar(plantacion);
  await dependencias.auditoria.registrar({
    ...{ recurso: 'cultivos.plantaciones', registroId: plantacionId, accion: 'cerrar' },
    anterior: { estado: anterior.estado, codigo: anterior.codigo },
  });
}

/** Al reabrir el cierre de un ciclo de formación, la plantación perdida vuelve a estar en formación. */
export async function devolverLaPlantacion(
  dependencias: DependenciasDeCierres,
  entrada: { ciclo: Ciclo; motivo: string },
): Promise<void> {
  const { ciclo, motivo } = entrada;
  const plantacionId = plantacionDe(ciclo);
  if (plantacionId === null) return;
  const plantacion = await plantacionExistente(dependencias.plantaciones, plantacionId);
  if (plantacion.instantanea().estado !== 'perdida') return;
  plantacion.deshacerPerdida();
  await dependencias.plantaciones.guardar(plantacion);
  await dependencias.auditoria.registrar({
    ...{ recurso: 'cultivos.plantaciones', registroId: plantacionId, accion: 'reabrir', motivo },
    anterior: { estado: 'perdida', codigo: plantacion.instantanea().codigo },
  });
}
