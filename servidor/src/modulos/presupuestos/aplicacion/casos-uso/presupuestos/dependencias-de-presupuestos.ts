import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CambioDePresupuestoRechazado } from '../../../dominio/errores-de-presupuestos.js';
import type { Presupuesto } from '../../../dominio/presupuesto.js';
import type { ConsultasPresupuestos } from '../../puertos/consultas-presupuestos.js';
import type { RepositorioPresupuestos } from '../../puertos/repositorio-presupuestos.js';
import type { RepositorioRenglones } from '../../puertos/repositorio-renglones.js';

/** Lo que usan los casos de uso de los presupuestos, sus renglones y sus cambios. */
export interface DependenciasDePresupuestos {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioPresupuestos;
  renglones: RepositorioRenglones;
  consultas: ConsultasPresupuestos;
  auditoria: Auditoria;
}

/**
 * El presupuesto, con candado.
 * @throws RecursoNoEncontrado si no existe o no es de la empresa.
 */
export async function presupuestoExistente(repositorio: RepositorioPresupuestos, id: string): Promise<Presupuesto> {
  const presupuesto = await repositorio.bloquear(Identificador.desde(id));
  if (!presupuesto) throw new RecursoNoEncontrado('El presupuesto');
  return presupuesto;
}

/** Igual, sin candado: para leer. @throws RecursoNoEncontrado si no existe o no es de la empresa. */
export async function presupuestoLeido(repositorio: RepositorioPresupuestos, id: string): Promise<Presupuesto> {
  const presupuesto = await repositorio.buscarPresupuesto(Identificador.desde(id));
  if (!presupuesto) throw new RecursoNoEncontrado('El presupuesto');
  return presupuesto;
}

/** La base también lo impide, pero sin decir cuál es. @throws CambioDePresupuestoRechazado si los meses están tomados. */
export async function exigirMesesLibres(repositorio: RepositorioPresupuestos, presupuesto: Presupuesto): Promise<void> {
  const otro = await repositorio.otroPrincipalEnSusMeses(presupuesto);
  if (otro)
    throw new CambioDePresupuestoRechazado(`«${otro}» ya es el principal en alguno de esos meses: quítele esa marca.`);
}
