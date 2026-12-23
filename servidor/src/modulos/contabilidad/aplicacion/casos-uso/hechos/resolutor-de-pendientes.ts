import { AltaPorContabilizar } from '../../../dominio/hechos/errores-de-hechos.js';
import type { PendienteQueResuelve } from '../../../dominio/hechos/plan-de-hecho.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

/** Da por resuelto sin partida el hecho que otro evento dejó sin efecto (la condonación anulada, §37.20). */
export async function resolverElPendiente(
  dependencias: Pick<DependenciasDeHechos, 'pendientes' | 'hechos'>,
  datos: { pendiente: PendienteQueResuelve; nombre: string; fecha: string },
): Promise<void> {
  const { nombre, llave, valor, nota } = datos.pendiente;
  const eventos = await dependencias.pendientes.conDato([nombre], { llave, valor });
  if (eventos.some(({ estado }) => estado === null)) throw new AltaPorContabilizar(datos.nombre);
  for (const { evento, estado } of eventos) {
    if (estado !== 'pendiente' && estado !== 'con_error') continue;
    const anotado = await dependencias.hechos.buscarBloqueando(evento.id);
    await dependencias.hechos.resolver({
      eventoId: evento.id,
      nombre: evento.nombre,
      fechaDelHecho: anotado?.fechaDelHecho ?? datos.fecha,
      estado: 'sin_partida',
      errorDetalle: nota,
    });
  }
}
