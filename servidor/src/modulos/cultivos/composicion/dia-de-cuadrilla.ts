import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import '../../core/contratos/empresas.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { DependenciasDelDia } from '../aplicacion/casos-uso/dia-de-cuadrilla/dependencias.js';
import { EnlacesConPlanilla } from '../aplicacion/casos-uso/dia-de-cuadrilla/enlazar-tipos-de-labor.js';
import { LugaresDeLasLabores } from '../aplicacion/casos-uso/dia-de-cuadrilla/lugares-para-labores.js';
import { RegistrarLaboresDelDia } from '../aplicacion/casos-uso/dia-de-cuadrilla/registrar-labores-del-dia.js';
import { FechaDeInicioEnMediador } from '../infraestructura/fecha-de-inicio-en-mediador.js';
import { JornalesDePlanillaEnConfiguracion } from '../infraestructura/jornales-de-planilla-en-configuracion.js';
import { ConsultasDeLaboresDrizzle } from '../infraestructura/persistencia/consultas-de-labores.drizzle.js';
import { EnlacesDeTiposDeLaborDrizzle } from '../infraestructura/persistencia/enlaces-de-tipos-de-labor.drizzle.js';
import { LaboresDelDiaDrizzle } from '../infraestructura/persistencia/labores-del-dia.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';

function dependenciasDelDia(): DependenciasDelDia {
  const { auditoria, reloj, correlativos } = dependenciasCompartidas();
  return {
    auditoria,
    reloj,
    correlativos,
    ciclos: new RepositorioCiclosDrizzle(),
    consultas: new ConsultasDeLaboresDrizzle(),
    labores: new LaboresDelDiaDrizzle(),
    jornales: new JornalesDePlanillaEnConfiguracion(),
    fechaDeInicio: new FechaDeInicioEnMediador(),
  };
}

/**
 * Atiende lo que «El día de la cuadrilla» de Planilla le pide a Cultivos. No tiene ruta HTTP ni permiso propio: lo exige
 * la ruta de Planilla. Devuelve un plugin vacío para encajar en la lista de rutas del módulo.
 */
export function atenderElDiaDeCuadrilla(): FastifyPluginAsync {
  const dependencias = dependenciasDelDia();
  const lugares = new LugaresDeLasLabores(dependencias);
  const registrar = new RegistrarLaboresDelDia(dependencias);
  const enlaces = new EnlacesConPlanilla(new EnlacesDeTiposDeLaborDrizzle());
  mediador.atender('cultivos', 'cultivos.lugares_para_labores', (datos, operador) => lugares.ejecutar(operador, datos));
  mediador.atender('cultivos', 'cultivos.registrar_labores_del_dia', (datos, operador) =>
    registrar.ejecutar(operador, datos),
  );
  mediador.atender('cultivos', 'cultivos.jornales_anotados', async ({ localidadId, fecha }) => ({
    labores: await dependencias.labores.conJornalesDeCultivos(localidadId, fecha),
  }));
  mediador.atender('cultivos', 'cultivos.tipos_de_labor_para_planilla', () => enlaces.sinEnlace());
  mediador.atender('cultivos', 'cultivos.enlaces_con_planilla', async (_datos, operador) =>
    enlaces.conPlanilla((await dependencias.jornales.rigeDesde(operador)) !== null),
  );
  mediador.atender('cultivos', 'cultivos.enlazar_tipos_de_labor', ({ enlaces: pares }) => enlaces.enlazar(pares));
  return async () => {};
}
