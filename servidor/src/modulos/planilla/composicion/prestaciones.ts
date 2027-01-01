import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { AvisosDePagoDePrestacion } from '../aplicacion/avisos-de-pago-de-prestacion.js';
import { RevisarPagoDePrestacion } from '../aplicacion/casos-uso/novedades/revisar-pago-de-prestacion.js';
import { ControlDeLoPagado } from '../aplicacion/control-de-lo-pagado.js';
import { LoDebidoDeLaPrestacion } from '../aplicacion/lo-debido-de-la-prestacion.js';
import { PrestacionesDeMas } from '../aplicacion/prestaciones-de-mas.js';
import { rutasDeAvisosDePrestacion } from '../http/avisos-de-prestacion.rutas.js';
import { DevengoDeLaProvisionDePlanillas } from '../infraestructura/devengo-de-la-provision.js';
import { ConsultasDeNovedadesDrizzle } from '../infraestructura/persistencia/consultas-de-novedades.drizzle.js';
import { ConsultasDePagosDePrestacionDrizzle } from '../infraestructura/persistencia/consultas-de-pagos-de-prestacion.drizzle.js';
import { LectorDeConceptosDeCalculoDrizzle } from '../infraestructura/persistencia/lector-de-conceptos-de-calculo.drizzle.js';
import { LectorDeRelacionDeLaPersonaDrizzle } from '../infraestructura/persistencia/lector-de-relacion-de-la-persona.drizzle.js';
import { LectorDeRelacionesSegunElTipo } from '../infraestructura/persistencia/lector-de-relaciones-segun-el-tipo.js';
import { PrestacionesDeLaPlanillaDrizzle } from '../infraestructura/persistencia/prestaciones-de-la-planilla.drizzle.js';
import { RepositorioDePlanillasDrizzle } from '../infraestructura/persistencia/repositorio-de-planillas.drizzle.js';
import { PoliticaDePrestacionesEnConfiguracion } from '../infraestructura/politica-de-prestaciones-en-configuracion.js';
import { PoliticasDeFiniquitoEnConfiguracion } from '../infraestructura/politicas-de-finiquito-en-configuracion.js';
import { lectorDeCifras } from './cifras.js';
import { lectorDeHistorialDeFiniquito } from './historial-de-finiquito.js';
import { sueldoDeLosComplementos } from './vacaciones.js';

/** Lo que hace falta para decir si un pago pasa de lo que corresponde. */
export function loDebidoDeLaPrestacion() {
  return new LoDebidoDeLaPrestacion({
    relaciones: new LectorDeRelacionDeLaPersonaDrizzle(),
    historial: lectorDeHistorialDeFiniquito(),
    politicas: new PoliticasDeFiniquitoEnConfiguracion(),
    cifras: lectorDeCifras,
    prestaciones: new PoliticaDePrestacionesEnConfiguracion(),
  });
}

/** Los avisos de un pago de aguinaldo o Bono 14, en el Excel y en la captura. */
export function avisosDePagoDePrestacion(planillas: RepositorioDePlanillasDrizzle) {
  return new AvisosDePagoDePrestacion({
    pagos: new ConsultasDePagosDePrestacionDrizzle(),
    loDebido: loDebidoDeLaPrestacion(),
    historial: lectorDeHistorialDeFiniquito(),
    politica: new PoliticaDePrestacionesEnConfiguracion(),
    devengo: new DevengoDeLaProvisionDePlanillas(planillas, new ModulosActivosDeLaCuentaEnRegistro()),
  });
}

export function rutasDeAvisosDelPago() {
  return rutasDeAvisosDePrestacion(
    new RevisarPagoDePrestacion({
      unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
      consultas: new ConsultasDeNovedadesDrizzle(),
      planillas: new RepositorioDePlanillasDrizzle(),
      avisos: avisosDePagoDePrestacion(new RepositorioDePlanillasDrizzle()),
    }),
  );
}

/** Lo que impide pagar dos veces un aguinaldo o un Bono 14, y lo que señala lo pagado de más (PL-20b). */
export function controlDePrestaciones() {
  const prestaciones = new PrestacionesDeLaPlanillaDrizzle();
  const historial = lectorDeHistorialDeFiniquito();
  const relaciones = new LectorDeRelacionesSegunElTipo();
  return {
    sueldoDeLosComplementos: sueldoDeLosComplementos(),
    loPagado: new ControlDeLoPagado({
      prestaciones,
      historial,
      relaciones,
      conceptos: new LectorDeConceptosDeCalculoDrizzle(),
      politicas: new PoliticasDeFiniquitoEnConfiguracion(),
      cifras: lectorDeCifras,
    }),
    prestacionesDeMas: new PrestacionesDeMas({
      prestaciones,
      historial,
      relaciones,
      loDebido: loDebidoDeLaPrestacion(),
      politica: new PoliticaDePrestacionesEnConfiguracion(),
    }),
  };
}
