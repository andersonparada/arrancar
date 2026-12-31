import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { PresupuestoInvalido } from '../../../dominio/errores-de-presupuestos.js';
import type { Renglon } from '../../../dominio/renglon.js';
import type { RenglonDto } from '../../dto/presupuesto.dto.js';
import type { RepositorioRubros } from '../../puertos/repositorio-rubros.js';
import type { DependenciasDePresupuestos } from '../presupuestos/dependencias-de-presupuestos.js';

export interface DependenciasDeRenglones extends DependenciasDePresupuestos {
  rubros: RepositorioRubros;
}

/** @throws PresupuestoInvalido si el rubro está inactivo. @throws RecursoNoEncontrado si no existe. */
export async function exigirRubroActivo(rubros: RepositorioRubros, rubroId: string): Promise<void> {
  const rubro = await rubros.buscar(Identificador.desde(rubroId));
  if (!rubro) throw new RecursoNoEncontrado('El rubro');
  if (!rubro.instantanea().activo) throw new PresupuestoInvalido('El rubro está inactivo: elija otro o reactívelo.');
}

/** @throws RecursoNoEncontrado si el renglón no es de ese presupuesto. */
export async function renglonDe(
  dependencias: DependenciasDeRenglones,
  { presupuestoId, renglonId }: { presupuestoId: string; renglonId: string },
): Promise<Renglon> {
  const encontrado = await dependencias.renglones.buscar(presupuestoId, renglonId);
  if (!encontrado) throw new RecursoNoEncontrado('El renglón');
  return encontrado.renglon;
}

export async function renglonLeido(
  dependencias: DependenciasDeRenglones,
  presupuestoId: string,
  renglonId: string,
): Promise<RenglonDto> {
  const leido = await dependencias.consultas.renglon(presupuestoId, renglonId);
  if (!leido) throw new RecursoNoEncontrado('El renglón');
  return leido;
}
