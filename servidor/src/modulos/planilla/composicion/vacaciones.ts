import {
  CalculadorDeVacaciones,
  type DependenciasDelCalculadorDeVacaciones,
} from '../aplicacion/calculador-de-vacaciones.js';
import { GocesDelCalculo } from '../aplicacion/goces-del-calculo.js';
import { LectorDeAcumuladosDrizzle } from '../infraestructura/persistencia/lector-de-acumulados.drizzle.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { CalcularGoce } from '../aplicacion/casos-uso/vacaciones/calcular-goce.js';
import { RegistrarGoce } from '../aplicacion/casos-uso/vacaciones/registrar-goce.js';
import { VerPasosParaAnularElGoce } from '../aplicacion/casos-uso/vacaciones/ver-pasos-para-anular.js';
import { PlanillasDelGoceDrizzle } from '../infraestructura/persistencia/planillas-del-goce.drizzle.js';
import { PrestacionesDeLaPlanillaDrizzle } from '../infraestructura/persistencia/prestaciones-de-la-planilla.drizzle.js';
import { LectorDeConstanciaDeVacaciones } from '../aplicacion/lector-de-constancia-de-vacaciones.js';
import type { ConsultasDeConstanciasDeVacaciones } from '../aplicacion/puertos/puertos-de-constancia-de-vacaciones.js';
import { PreparadorDeGoce } from '../aplicacion/preparador-de-goce.js';
import { ValoradorDelGoce } from '../aplicacion/valorador-del-goce.js';
import { rutasDeVacaciones } from '../http/vacaciones.rutas.js';
import { ConsultasDeConstanciasDeVacacionesDrizzle } from '../infraestructura/persistencia/consultas-de-constancias-de-vacaciones.drizzle.js';
import { ConsultasDeGocesDrizzle } from '../infraestructura/persistencia/consultas-de-goces.drizzle.js';
import { ConsultasDeNovedadesDrizzle } from '../infraestructura/persistencia/consultas-de-novedades.drizzle.js';
import { DepartamentosDeLocalidadesDrizzle } from '../infraestructura/persistencia/departamentos-de-localidades.drizzle.js';
import { LectorDeRelacionDeLaPersonaDrizzle } from '../infraestructura/persistencia/lector-de-relacion-de-la-persona.drizzle.js';
import { RepositorioDeNovedadesDrizzle } from '../infraestructura/persistencia/repositorio-de-novedades.drizzle.js';
import { PoliticasDeFiniquitoEnConfiguracion } from '../infraestructura/politicas-de-finiquito-en-configuracion.js';
import { PoliticasDeGoceEnConfiguracion } from '../infraestructura/politicas-de-goce-en-configuracion.js';
import { lectorDeCifras } from './cifras.js';
import { calendarioDelGoce, lectorDeHistorialDeFiniquito } from './historial-de-finiquito.js';

function valoradorDelGoce() {
  return new ValoradorDelGoce({
    consultas: new ConsultasDeNovedadesDrizzle(),
    relaciones: new LectorDeRelacionDeLaPersonaDrizzle(),
    historial: lectorDeHistorialDeFiniquito(),
    politicas: new PoliticasDeFiniquitoEnConfiguracion(),
    politicasDeGoce: new PoliticasDeGoceEnConfiguracion(),
    cifras: lectorDeCifras,
    departamentos: new DepartamentosDeLocalidadesDrizzle(),
  });
}

type ComunDelCalculo = Omit<DependenciasDelCalculadorDeVacaciones, 'goces' | 'valorador' | 'acumulados'>;

/** Lo que el cálculo de las planillas necesita de los goces: los días que la ordinaria salta y la planilla que los paga. */
export function calculoDeGoces(comun: ComunDelCalculo) {
  const goces = new ConsultasDeGocesDrizzle();
  const valorador = valoradorDelGoce();
  return {
    goces: new GocesDelCalculo({ goces, valorador }),
    vacaciones: new CalculadorDeVacaciones({ ...comun, goces, valorador, acumulados: new LectorDeAcumuladosDrizzle() }),
  };
}

export function lectorDeConstanciaDeVacaciones(consultas: ConsultasDeConstanciasDeVacaciones) {
  return new LectorDeConstanciaDeVacaciones({
    consultas,
    valorador: valoradorDelGoce(),
    calendario: calendarioDelGoce(),
  });
}

function preparadorDeGoce() {
  return new PreparadorDeGoce({
    valorador: valoradorDelGoce(),
    politicasDeGoce: new PoliticasDeGoceEnConfiguracion(),
    calendario: calendarioDelGoce(),
    goces: new ConsultasDeGocesDrizzle(),
  });
}

function pasosParaAnular() {
  return new VerPasosParaAnularElGoce({
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    consultas: new ConsultasDeNovedadesDrizzle(),
    goces: new ConsultasDeGocesDrizzle(),
    planillas: new PlanillasDelGoceDrizzle(),
    prestaciones: new PrestacionesDeLaPlanillaDrizzle(),
  });
}

export function rutasDelGoceDeVacaciones() {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  const preparador = preparadorDeGoce();
  return rutasDeVacaciones({
    pasosParaAnular: pasosParaAnular(),
    calcular: new CalcularGoce(unidadDeTrabajo, preparador),
    registrar: new RegistrarGoce({
      unidadDeTrabajo,
      auditoria,
      preparador,
      constancia: lectorDeConstanciaDeVacaciones(new ConsultasDeConstanciasDeVacacionesDrizzle()),
      novedades: new RepositorioDeNovedadesDrizzle(),
      consultas: new ConsultasDeNovedadesDrizzle(),
    }),
  });
}
