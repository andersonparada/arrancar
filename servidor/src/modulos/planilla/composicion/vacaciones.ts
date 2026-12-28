import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { CalendarioDelGoceDeLaPersona } from '../aplicacion/calendario-del-goce.js';
import { CalcularGoce } from '../aplicacion/casos-uso/vacaciones/calcular-goce.js';
import { RegistrarGoce } from '../aplicacion/casos-uso/vacaciones/registrar-goce.js';
import { PreparadorDeGoce } from '../aplicacion/preparador-de-goce.js';
import { rutasDeVacaciones } from '../http/vacaciones.rutas.js';
import { ConsultasDeDiasDrizzle } from '../infraestructura/persistencia/consultas-de-dias.drizzle.js';
import { ConsultasDeGocesDrizzle } from '../infraestructura/persistencia/consultas-de-goces.drizzle.js';
import { ConsultasDeNovedadesDrizzle } from '../infraestructura/persistencia/consultas-de-novedades.drizzle.js';
import { DepartamentosDeLocalidadesDrizzle } from '../infraestructura/persistencia/departamentos-de-localidades.drizzle.js';
import { LectorDeFiestasDrizzle } from '../infraestructura/persistencia/lector-de-fiestas.drizzle.js';
import { LectorDeHistorialDeFiniquitoDrizzle } from '../infraestructura/persistencia/lector-de-historial-de-finiquito.drizzle.js';
import { LectorDeRelacionDeLaPersonaDrizzle } from '../infraestructura/persistencia/lector-de-relacion-de-la-persona.drizzle.js';
import { RepositorioDeNovedadesDrizzle } from '../infraestructura/persistencia/repositorio-de-novedades.drizzle.js';
import { PoliticasDeFiniquitoEnConfiguracion } from '../infraestructura/politicas-de-finiquito-en-configuracion.js';
import { PoliticasDeGoceEnConfiguracion } from '../infraestructura/politicas-de-goce-en-configuracion.js';
import { calendarioLaboralDePlanilla, lectorDeCifras } from './cifras.js';

function preparadorDeGoce() {
  const consultasDeDias = new ConsultasDeDiasDrizzle();
  return new PreparadorDeGoce({
    consultas: new ConsultasDeNovedadesDrizzle(),
    relaciones: new LectorDeRelacionDeLaPersonaDrizzle(),
    historial: new LectorDeHistorialDeFiniquitoDrizzle(),
    politicas: new PoliticasDeFiniquitoEnConfiguracion(),
    politicasDeGoce: new PoliticasDeGoceEnConfiguracion(),
    cifras: lectorDeCifras,
    calendario: new CalendarioDelGoceDeLaPersona({
      calendario: calendarioLaboralDePlanilla,
      fiestas: new LectorDeFiestasDrizzle(),
      consultas: consultasDeDias,
    }),
    departamentos: new DepartamentosDeLocalidadesDrizzle(),
    goces: new ConsultasDeGocesDrizzle(),
  });
}

export function rutasDelGoceDeVacaciones() {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  const preparador = preparadorDeGoce();
  return rutasDeVacaciones({
    calcular: new CalcularGoce(unidadDeTrabajo, preparador),
    registrar: new RegistrarGoce({
      unidadDeTrabajo,
      auditoria,
      preparador,
      novedades: new RepositorioDeNovedadesDrizzle(),
      consultas: new ConsultasDeNovedadesDrizzle(),
      // GOCE-1b agrega «planilla» y «ya_pagado»: hasta entonces la ordinaria no salta los días del goce.
      pagosDisponibles: ['con_su_sueldo'],
    }),
  });
}
