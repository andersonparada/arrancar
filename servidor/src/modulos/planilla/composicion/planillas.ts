import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularNovedad } from '../aplicacion/casos-uso/novedades/anular-novedad.js';
import { ListarNovedades, ListarNovedadesDeLaPlanilla } from '../aplicacion/casos-uso/novedades/listar-novedades.js';
import { RegistrarNovedades } from '../aplicacion/casos-uso/novedades/registrar-novedades.js';
import { CrearPlanilla } from '../aplicacion/casos-uso/planillas/crear-planilla.js';
import { DescartarPlanilla } from '../aplicacion/casos-uso/planillas/descartar-planilla.js';
import { ListarPlanillas, ObtenerPlanilla } from '../aplicacion/casos-uso/planillas/listar-y-obtener-planillas.js';
import { SugerirPlanilla } from '../aplicacion/casos-uso/planillas/sugerir-planilla.js';
import { NovedadesControlador } from '../http/novedades.controlador.js';
import { PlanillasControlador } from '../http/planillas.controlador.js';
import { rutasDePlanillasYNovedades } from '../http/planillas.rutas.js';
import { ConsultasDeNovedadesDrizzle } from '../infraestructura/persistencia/consultas-de-novedades.drizzle.js';
import { ConsultasDePlanillasDrizzle } from '../infraestructura/persistencia/consultas-de-planillas.drizzle.js';
import { RegistroDeIntervinientesDrizzle } from '../infraestructura/persistencia/registro-de-intervinientes.drizzle.js';
import { RepositorioDeNovedadesDrizzle } from '../infraestructura/persistencia/repositorio-de-novedades.drizzle.js';
import { RepositorioDePlanillasDrizzle } from '../infraestructura/persistencia/repositorio-de-planillas.drizzle.js';
import { RepositorioGruposDePagoDrizzle } from '../infraestructura/persistencia/repositorio-grupos-de-pago.drizzle.js';
import { lectorDeCifras } from './cifras.js';

/** Raíz de composición de las planillas y sus novedades: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeLasPlanillas() {
  const planillas = new RepositorioDePlanillasDrizzle();
  return rutasDePlanillasYNovedades(controladorDePlanillas(planillas), controladorDeNovedades(planillas));
}

function controladorDePlanillas(planillas: RepositorioDePlanillasDrizzle) {
  const { unidadDeTrabajo, auditoria, reloj, correlativos } = dependenciasCompartidas();
  const dependencias = {
    unidadDeTrabajo,
    auditoria,
    reloj,
    correlativos,
    planillas,
    consultas: new ConsultasDePlanillasDrizzle(),
    grupos: new RepositorioGruposDePagoDrizzle(),
  };
  return new PlanillasControlador({
    listar: new ListarPlanillas(dependencias),
    obtener: new ObtenerPlanilla(dependencias),
    sugerir: new SugerirPlanilla(dependencias),
    crear: new CrearPlanilla(dependencias),
    descartar: new DescartarPlanilla(dependencias),
  });
}

function controladorDeNovedades(planillas: RepositorioDePlanillasDrizzle) {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  const dependencias = {
    unidadDeTrabajo,
    auditoria,
    planillas,
    novedades: new RepositorioDeNovedadesDrizzle(),
    consultas: new ConsultasDeNovedadesDrizzle(),
    intervinientes: new RegistroDeIntervinientesDrizzle(),
    cifras: lectorDeCifras,
  };
  return new NovedadesControlador({
    listar: new ListarNovedades(dependencias),
    listarDeLaPlanilla: new ListarNovedadesDeLaPlanilla(dependencias),
    registrar: new RegistrarNovedades(dependencias),
    anular: new AnularNovedad(dependencias),
  });
}
