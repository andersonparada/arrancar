import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import type { DependenciasDePresupuestos } from '../aplicacion/casos-uso/presupuestos/dependencias-de-presupuestos.js';
import { ConsultasPresupuestosDrizzle } from '../infraestructura/persistencia/consultas-presupuestos.drizzle.js';
import { RepositorioPresupuestosDrizzle } from '../infraestructura/persistencia/repositorio-presupuestos.drizzle.js';
import { RepositorioRenglonesDrizzle } from '../infraestructura/persistencia/repositorio-renglones.drizzle.js';

/** Lo que comparten los presupuestos, sus renglones y sus cambios. */
export function dependenciasDePresupuestos(): DependenciasDePresupuestos {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    repositorio: new RepositorioPresupuestosDrizzle(),
    renglones: new RepositorioRenglonesDrizzle(),
    consultas: new ConsultasPresupuestosDrizzle(),
  };
}
