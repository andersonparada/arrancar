import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { DivisionDeCiclo } from '../../../dominio/division-de-ciclo.js';
import { datosConLaRebajaDevuelta, datosDeRenglonBorrado } from '../../../dominio/rebaja-de-presupuesto.js';
import type { RebajaDePresupuesto } from '../../../dominio/rebaja-de-presupuesto.js';
import { RenglonDePresupuesto, type RenglonDePresupuestoId } from '../../../dominio/renglon-de-presupuesto.js';
import type { DependenciasDeDivisiones } from './dependencias-de-divisiones.js';

/** Suma lo rebajado al renglón que tenga hoy el origen (aunque se haya editado) o lo recrea si se borró. */
async function devolverRebaja(
  dependencias: DependenciasDeDivisiones,
  entrada: { rebaja: RebajaDePresupuesto; division: DivisionDeCiclo; operador: Operador },
): Promise<void> {
  const { rebaja, division, operador } = entrada;
  const { presupuesto } = dependencias;
  const actual = await presupuesto.buscar(Identificador.desde(rebaja.renglonId) as RenglonDePresupuestoId);
  if (actual) {
    const { id: _id, empresaId: _e, cicloId: _c, localidadId: _l, ...propias } = actual.instantanea();
    actual.cambiarDatos(datosConLaRebajaDevuelta({ ...propias, monto: null }, rebaja));
    await presupuesto.guardar(actual);
    return;
  }
  const { cicloDeOrigenId, localidadId } = division.instantanea();
  const contexto = {
    empresaId: Identificador.desde<'Empresa'>(operador.empresaId),
    cicloId: cicloDeOrigenId,
    localidadId,
  };
  await presupuesto.agregar([RenglonDePresupuesto.crear(contexto, datosDeRenglonBorrado(rebaja))]);
}

/**
 * Al deshacer una división, le devuelve al presupuesto del ciclo de origen lo que se le rebajó al dividir: suma la
 * diferencia sobre el renglón tal como esté hoy y, si se borró, lo recrea.
 */
export async function devolverPresupuesto(
  dependencias: DependenciasDeDivisiones,
  division: DivisionDeCiclo,
  operador: Operador,
): Promise<void> {
  const rebajas = await dependencias.repositorio.rebajasDe(division.id);
  for (const rebaja of rebajas) await devolverRebaja(dependencias, { rebaja, division, operador });
}
