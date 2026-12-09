import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { TrasladoALaMismaCaja } from '../../../dominio/errores-de-movimientos.js';
import type { PropiedadesDeMovimiento } from '../../../dominio/movimiento-de-caja.js';
import type { Turno } from '../../../dominio/turno.js';
import { exento } from '../../guardia-de-funciones.js';
import { RECURSO_DE_CAJAS } from '../../ve-todas-las-cajas.js';
import type { DependenciasDeMovimientos } from './dependencias-de-movimientos.js';

const LECTURA_PREVIA = exento('Lectura previa de quién ve el traslado; la función la exige el caso de uso');

/** El movimiento que se resuelve y el turno que el cliente dice que recibe (traslados). */
export interface ResolucionDeTraslado {
  movimientoId: string;
  turnoDestinoId: string | null;
}

/**
 * El responsable de un turno abierto no tiene por qué ver la caja de donde sale el traslado (S-02): para aceptarlo o
 * rechazarlo la transacción abre el alcance de las cajas, solo si el turno indicado es suyo y el movimiento no es de
 * una caja que ya ve con un tipo distinto de traslado. Si no lo ve, el caso de uso comprueba dentro de la transacción
 * que sea un traslado (si no, responde que no existe).
 */
export async function operadorQueVeElTraslado(
  dependencias: DependenciasDeMovimientos,
  operador: Operador,
  resolucion: ResolucionDeTraslado,
): Promise<Operador> {
  const { guardia, turnos, consultas } = dependencias;
  if (!resolucion.turnoDestinoId) return operador;
  const turnoId = resolucion.turnoDestinoId;
  const turno = await guardia.ejecutar(operador, LECTURA_PREVIA, () => turnos.bloquear(turnoId, 'compartir'));
  if (turno?.instantanea().responsableId !== operador.usuarioId) return operador;
  const visible = await guardia.ejecutar(operador, LECTURA_PREVIA, () =>
    consultas.obtener(resolucion.movimientoId).catch((error: unknown) => {
      if (error instanceof RecursoNoEncontrado) return null;
      throw error;
    }),
  );
  if (visible && visible.tipo !== 'traslado') return operador;
  return { ...operador, recursosAlcanceTotal: [...(operador.recursosAlcanceTotal ?? []), RECURSO_DE_CAJAS] };
}

/** Con el alcance ampliado solo se resuelven traslados: cualquier otro movimiento es, para el operador, inexistente. */
export function exigirTrasladoSiSeAmplio(ampliado: boolean, propias: PropiedadesDeMovimiento): void {
  if (ampliado && propias.tipo !== 'traslado') throw new RecursoNoEncontrado('El movimiento');
}

/**
 * El turno abierto, de otra caja y a cargo del operador, donde entra el dinero del traslado.
 * @throws RecursoNoEncontrado si no se indicó turno o no existe.
 * @throws TurnoNoAbierto, TrasladoALaMismaCaja, AccesoDenegado si el turno no es suyo.
 */
export async function turnoQueRecibeElTraslado(
  dependencias: DependenciasDeMovimientos,
  operador: Operador,
  resolucion: ResolucionDeTraslado & { cajaDeOrigenId: string },
): Promise<Turno> {
  const { turnoDestinoId, cajaDeOrigenId } = resolucion;
  const destino = turnoDestinoId ? await dependencias.turnos.bloquear(turnoDestinoId, 'compartir') : null;
  if (!destino) throw new RecursoNoEncontrado('El turno que recibe');
  destino.exigirAbierto();
  if (destino.instantanea().cajaId === cajaDeOrigenId) throw new TrasladoALaMismaCaja();
  if (destino.instantanea().responsableId !== operador.usuarioId) throw new AccesoDenegado();
  return destino;
}
