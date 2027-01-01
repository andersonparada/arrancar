import {
  CalculadorDeVacaciones,
  type DependenciasDelCalculadorDeVacaciones,
} from '../aplicacion/calculador-de-vacaciones.js';
import { ComplementosAlDia } from '../aplicacion/complementos-al-dia.js';
import { ComplementosDelFiniquito } from '../aplicacion/complementos-del-finiquito.js';
import { MedidorDeComplementos } from '../aplicacion/medidor-de-complementos.js';
import { SueldoDeLosComplementos } from '../aplicacion/sueldo-de-los-complementos.js';
import { GocesDelCalculo } from '../aplicacion/goces-del-calculo.js';
import { SeptimosDelGoce } from '../aplicacion/septimos-del-goce.js';
import { LectorDeConceptosDeCalculoDrizzle } from '../infraestructura/persistencia/lector-de-conceptos-de-calculo.drizzle.js';
import { LectorDePersonasDeCalculoDrizzle } from '../infraestructura/persistencia/lector-de-personas-de-calculo.drizzle.js';
import { RepositorioGruposDePagoDrizzle } from '../infraestructura/persistencia/repositorio-grupos-de-pago.drizzle.js';
import { PoliticasDeLaPlanillaEnConfiguracion } from '../infraestructura/politicas-de-la-planilla-en-configuracion.js';
import { armadorDeEntradas } from './armador-de-entradas.js';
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

type ComunDelCalculo = Omit<
  DependenciasDelCalculadorDeVacaciones,
  'goces' | 'valorador' | 'acumulados' | 'septimos' | 'medidor'
>;

/** Lo que falta del séptimo de las semanas de un goce, con el mismo motor de la planilla. */
function septimosDelGoce(comun: ComunDelCalculo, goces: ConsultasDeGocesDrizzle, delCalculo: GocesDelCalculo) {
  const { grupos, conceptos, personas, armador, politicas } = comun;
  const lectores = { grupos, conceptos, personas, armador, politicas };
  return new SeptimosDelGoce({ ...lectores, ordinarias: goces, goces: delCalculo });
}

const medidorDeComplementos = (valorador: ValoradorDelGoce) =>
  new MedidorDeComplementos(valorador, new SueldoDeLosComplementos({ historial: lectorDeHistorialDeFiniquito() }));

/** Que al aprobar, el complemento de cada goce siga siendo el que se calculó. */
export const complementosAlDia = () =>
  new ComplementosAlDia({
    goces: new ConsultasDeGocesDrizzle(),
    medidor: medidorDeComplementos(valoradorDelGoce()),
    historial: lectorDeHistorialDeFiniquito(),
  });

/** Los complementos de vacaciones que ninguna planilla pagó, para el finiquito (PL-COM-e). */
export const complementosDelFiniquito = () =>
  new ComplementosDelFiniquito({
    goces: new ConsultasDeGocesDrizzle(),
    medidor: medidorDeComplementos(valoradorDelGoce()),
  });

/** Lo que el cálculo de las planillas necesita de los goces: los días que la ordinaria salta y la planilla que los paga. */
export function calculoDeGoces(comun: ComunDelCalculo) {
  const goces = new ConsultasDeGocesDrizzle();
  const valorador = valoradorDelGoce();
  const delCalculo = new GocesDelCalculo({ goces, valorador });
  const septimos = septimosDelGoce(comun, goces, delCalculo);
  const acumulados = new LectorDeAcumuladosDrizzle();
  return {
    goces: delCalculo,
    vacaciones: new CalculadorDeVacaciones({
      ...comun,
      goces,
      valorador,
      acumulados,
      septimos,
      medidor: medidorDeComplementos(valorador),
    }),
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
  const goces = new ConsultasDeGocesDrizzle();
  const comun = {
    grupos: new RepositorioGruposDePagoDrizzle(),
    conceptos: new LectorDeConceptosDeCalculoDrizzle(),
    personas: new LectorDePersonasDeCalculoDrizzle(),
    armador: armadorDeEntradas(),
    politicas: new PoliticasDeLaPlanillaEnConfiguracion(),
  };
  const delCalculo = new GocesDelCalculo({ goces, valorador: valoradorDelGoce() });
  return new PreparadorDeGoce({
    septimos: septimosDelGoce(comun, goces, delCalculo),
    valorador: valoradorDelGoce(),
    politicasDeGoce: new PoliticasDeGoceEnConfiguracion(),
    calendario: calendarioDelGoce(),
    goces,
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
