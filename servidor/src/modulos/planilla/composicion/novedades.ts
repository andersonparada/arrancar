import { ConsultasDeGocesDrizzle } from '../infraestructura/persistencia/consultas-de-goces.drizzle.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularNovedad } from '../aplicacion/casos-uso/novedades/anular-novedad.js';
import type { DependenciasDeNovedades } from '../aplicacion/casos-uso/novedades/dependencias-de-novedades.js';
import { ListarNovedades, ListarNovedadesDeLaPlanilla } from '../aplicacion/casos-uso/novedades/listar-novedades.js';
import { JustificarFalta } from '../aplicacion/casos-uso/novedades/justificar-falta.js';
import type { VolverABorrador } from '../aplicacion/casos-uso/planillas/volver-a-borrador.js';
import { RegistrarNovedades } from '../aplicacion/casos-uso/novedades/registrar-novedades.js';
import { NovedadesControlador } from '../http/novedades.controlador.js';
import { ConsultasDeNovedadesDrizzle } from '../infraestructura/persistencia/consultas-de-novedades.drizzle.js';
import { RegistroDeIntervinientesDrizzle } from '../infraestructura/persistencia/registro-de-intervinientes.drizzle.js';
import { RegistroDeOperacionesDrizzle } from '../infraestructura/persistencia/registro-de-operaciones.drizzle.js';
import { RepositorioDeNovedadesDrizzle } from '../infraestructura/persistencia/repositorio-de-novedades.drizzle.js';
import type { RepositorioDePlanillasDrizzle } from '../infraestructura/persistencia/repositorio-de-planillas.drizzle.js';
import { lectorDeCifras } from './cifras.js';
import { descansosDeLaPersona } from './descansos.js';

/** Lo que usan los casos de uso de las novedades: el único lugar donde se eligen sus implementaciones. */
export function dependenciasDeNovedades(planillas: RepositorioDePlanillasDrizzle): DependenciasDeNovedades {
  const { unidadDeTrabajo, auditoria, reloj } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    planillas,
    novedades: new RepositorioDeNovedadesDrizzle(),
    consultas: new ConsultasDeNovedadesDrizzle(),
    operaciones: new RegistroDeOperacionesDrizzle(),
    intervinientes: new RegistroDeIntervinientesDrizzle(),
    cifras: lectorDeCifras,
    descansos: descansosDeLaPersona(),
  };
}

export function controladorDeNovedades(planillas: RepositorioDePlanillasDrizzle, volverABorrador: VolverABorrador) {
  const dependencias = dependenciasDeNovedades(planillas);
  const registrar = new RegistrarNovedades(dependencias);
  const anular = new AnularNovedad({ ...dependencias, goces: new ConsultasDeGocesDrizzle() });
  return new NovedadesControlador({
    listar: new ListarNovedades(dependencias),
    listarDeLaPlanilla: new ListarNovedadesDeLaPlanilla(dependencias),
    registrar,
    anular,
    justificar: new JustificarFalta({ ...dependencias, registrar, anular, volverABorrador }),
  });
}
