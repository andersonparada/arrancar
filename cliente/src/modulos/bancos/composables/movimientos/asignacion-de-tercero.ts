import type { Movimiento } from '../../servicios/movimientos.api';
import type { AsignacionDeTercero } from '../../servicios/terceros-del-movimiento.api';

type Candidato = Pick<Movimiento, 'id' | 'tipo' | 'puedeAsignarTercero'>;

/** Las notas y los cheques se corrigen con permisos distintos. */
export const permisoParaAsignar = ({ tipo }: Pick<Movimiento, 'tipo'>): string =>
  tipo === 'cheque' ? 'bancos.cheques.reclasificar' : 'bancos.notas.editar';

export const sePuedeAsignar = (movimiento: Candidato, puede: (permiso: string) => boolean): boolean =>
  movimiento.puedeAsignarTercero && puede(permisoParaAsignar(movimiento));

/** Lo elegido, separado en lo que va a cada ruta; las clases sin nada no salen. */
export function asignacionesPorClase(
  candidatos: readonly Candidato[],
  elegidos: readonly string[],
  terceroId: string | null,
): Array<['notas' | 'cheques', AsignacionDeTercero[]]> {
  const de = (esCheque: boolean) =>
    candidatos
      .filter(({ id, tipo }) => elegidos.includes(id) && (tipo === 'cheque') === esCheque)
      .map(({ id }) => ({ movimientoId: id, terceroId }));
  const grupos: Array<['notas' | 'cheques', AsignacionDeTercero[]]> = [
    ['notas', de(false)],
    ['cheques', de(true)],
  ];
  return grupos.filter(([, asignaciones]) => asignaciones.length > 0);
}
