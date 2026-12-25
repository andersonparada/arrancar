import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import '../../core/contratos/cultivos.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import { AnularCostoDePlanilla } from '../aplicacion/casos-uso/costo-de-planilla/anular-costo-de-planilla.js';
import { AsignarCostoDePlanilla } from '../aplicacion/casos-uso/costo-de-planilla/asignar-costo-de-planilla.js';
import { SiembrasCerradasDeLaPlanilla } from '../aplicacion/casos-uso/costo-de-planilla/siembras-cerradas-de-la-planilla.js';
import type { DependenciasDelCostoDePlanilla } from '../aplicacion/casos-uso/costo-de-planilla/dependencias.js';
import { AuxiliarDeCostosDrizzle } from '../infraestructura/persistencia/auxiliar-de-costos.drizzle.js';
import { BolsaDeLaLocalidadDrizzle } from '../infraestructura/persistencia/bolsa-de-la-localidad.drizzle.js';
import { CostosDePlanillaDrizzle } from '../infraestructura/persistencia/costos-de-planilla.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';

function dependenciasDelCosto(): DependenciasDelCostoDePlanilla {
  const { auditoria, publicadorDeEventos } = dependenciasCompartidas();
  return {
    auditoria,
    publicadorDeEventos,
    costos: new CostosDePlanillaDrizzle(),
    ciclos: new RepositorioCiclosDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    bolsa: new BolsaDeLaLocalidadDrizzle(),
  };
}

/**
 * Atiende el costo que Planilla manda al aprobar y al anular (PL-11b). No tiene ruta ni permiso propio: lo exige la
 * ruta de Planilla. Devuelve un plugin vacío para encajar en la lista de rutas del módulo.
 */
export function atenderElCostoDePlanilla(): FastifyPluginAsync {
  const dependencias = dependenciasDelCosto();
  const asignar = new AsignarCostoDePlanilla(dependencias);
  const anular = new AnularCostoDePlanilla(dependencias);
  mediador.atender('cultivos', 'cultivos.asignar_costo_de_planilla', (orden, operador) =>
    asignar.ejecutar(operador, orden),
  );
  mediador.atender('cultivos', 'cultivos.anular_costo_de_planilla', (datos, operador) =>
    anular.ejecutar(operador, datos),
  );
  const cerradas = new SiembrasCerradasDeLaPlanilla(dependencias);
  mediador.atender('cultivos', 'cultivos.siembras_cerradas_de_la_planilla', ({ planillaId }) =>
    cerradas.ejecutar(planillaId),
  );
  return async () => {};
}
