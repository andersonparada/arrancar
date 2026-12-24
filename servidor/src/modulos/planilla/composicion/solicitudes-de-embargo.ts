import type { Auditoria } from '../../core/compartido/aplicacion/auditoria.js';
import { SolicitudesDeEmbargo } from '../aplicacion/casos-uso/embargos/solicitudes-de-embargo.js';
import { RepositorioDeOrdenesDrizzle } from '../infraestructura/persistencia/repositorio-de-ordenes.drizzle.js';
import { ReglasDeSegundaPersonaDrizzle } from '../infraestructura/persistencia/reglas-de-segunda-persona.drizzle.js';
import { RepositorioDeAutorizacionesDrizzle } from '../infraestructura/persistencia/repositorio-de-autorizaciones.drizzle.js';
import { RepositorioDeResolucionesDrizzle } from '../infraestructura/persistencia/repositorio-de-resoluciones.drizzle.js';

/** Lo de la segunda persona, que comparten los descuentos y las rutas de embargos. */
export function segundaPersonaDeEmbargos(auditoria: Auditoria) {
  const reglas = new ReglasDeSegundaPersonaDrizzle();
  const autorizaciones = new RepositorioDeAutorizacionesDrizzle();
  return {
    reglas,
    autorizaciones,
    resoluciones: new RepositorioDeResolucionesDrizzle(),
    ordenes: new RepositorioDeOrdenesDrizzle(),
    solicitudes: new SolicitudesDeEmbargo({ reglas, autorizaciones, auditoria }),
  };
}
