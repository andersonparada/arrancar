import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { remedidaDeDevoluciones } from './remedida-de-devoluciones.js';
import { RepartidorDeCostos } from '../aplicacion/repartidor-de-costos.js';
import { LecturasDelRepartoDrizzle } from '../infraestructura/persistencia/lecturas-del-reparto.drizzle.js';
import { CostoEnCultivosPorMediador } from '../infraestructura/costo-en-cultivos-por-mediador.js';
import { LaboresEnCultivosPorMediador } from '../infraestructura/labores-en-cultivos-por-mediador.js';
import { SembrarConceptosDeLey } from '../aplicacion/casos-uso/conceptos/sembrar-conceptos-de-ley.js';
import { RepositorioConceptosDrizzle } from '../infraestructura/persistencia/repositorio-conceptos.drizzle.js';
import { deLosDias } from './dias-sin-anotar.js';
import { VerRevisionDeLaPlanilla } from '../aplicacion/casos-uso/planillas/ver-revision-de-la-planilla.js';
import { rutasDeRevisionDeLaPlanilla } from '../http/revision-de-la-planilla.rutas.js';
import { ConsultarJornadasDeLaPlanilla } from '../aplicacion/casos-uso/planillas/consultar-jornadas-de-la-planilla.js';
import { rutasDeJornadasDeLaPlanilla } from '../http/jornadas-de-la-planilla.rutas.js';
import { RetencionesDeLaPlanillaDrizzle } from '../infraestructura/persistencia/retenciones-de-la-planilla.drizzle.js';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { ConsultasDeDescuentosDrizzle } from '../infraestructura/persistencia/consultas-de-descuentos.drizzle.js';
import { RepositorioDeDescuentosDrizzle } from '../infraestructura/persistencia/repositorio-de-descuentos.drizzle.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { PeriodosContablesEnMediador } from '../../core/compartido/infraestructura/periodos-contables-en-mediador.js';
import { ArmadorDeEntradas } from '../aplicacion/armador-de-entradas.js';
import { CalculadorDeFiniquito } from '../aplicacion/calculador-de-finiquito.js';
import { CalculadorDeLaPlanilla } from '../aplicacion/calculador-de-planilla.js';
import { CrearPlanillaDeFiniquito } from '../aplicacion/casos-uso/finiquito/crear-planilla-de-finiquito.js';
import { AjustarLinea } from '../aplicacion/casos-uso/planillas/ajustar-linea.js';
import { AnularPlanilla } from '../aplicacion/casos-uso/planillas/anular-planilla.js';
import { AprobarPlanilla } from '../aplicacion/casos-uso/planillas/aprobar-planilla.js';
import { CalcularPlanilla } from '../aplicacion/casos-uso/planillas/calcular-planilla.js';
import { CrearComplementaria } from '../aplicacion/casos-uso/planillas/crear-complementaria.js';
import { CrearPlanilla } from '../aplicacion/casos-uso/planillas/crear-planilla.js';
import { DescartarPlanilla } from '../aplicacion/casos-uso/planillas/descartar-planilla.js';
import type { DependenciasDeCalculo } from '../aplicacion/casos-uso/planillas/dependencias-de-calculo.js';
import { ListarPlanillas, ObtenerPlanilla } from '../aplicacion/casos-uso/planillas/listar-y-obtener-planillas.js';
import {
  CambiosDesdeLaUltimaAprobada,
  ListarComputosDeFiniquito,
  ListarRecibos,
} from '../aplicacion/casos-uso/planillas/recibos-y-ficha.js';
import { SugerirPlanilla } from '../aplicacion/casos-uso/planillas/sugerir-planilla.js';
import { VolverABorrador } from '../aplicacion/casos-uso/planillas/volver-a-borrador.js';
import { CalculoControlador } from '../http/calculo.controlador.js';
import { rutasDeCalculo } from '../http/calculo.rutas.js';
import { PlanillasControlador } from '../http/planillas.controlador.js';
import { rutasDePlanillasYNovedades } from '../http/planillas.rutas.js';
import { ConsultasDeAprobacionDrizzle } from '../infraestructura/persistencia/consultas-de-aprobacion.drizzle.js';
import { ConsultasDeCambiosDrizzle } from '../infraestructura/persistencia/consultas-de-cambios.drizzle.js';
import { ConsultasDePlanillasDrizzle } from '../infraestructura/persistencia/consultas-de-planillas.drizzle.js';
import { ConsultasDeRecibosDrizzle } from '../infraestructura/persistencia/consultas-de-recibos.drizzle.js';
import { LectorDeAcumuladosDrizzle } from '../infraestructura/persistencia/lector-de-acumulados.drizzle.js';
import { LectorDeOrdinarioDeLaVentanaDrizzle } from '../infraestructura/persistencia/lector-de-ordinario-de-la-ventana.drizzle.js';
import { LectorDeDescuentosDeCalculoDrizzle } from '../infraestructura/persistencia/lector-de-descuentos-de-calculo.drizzle.js';
import { LectorDeConceptosDeCalculoDrizzle } from '../infraestructura/persistencia/lector-de-conceptos-de-calculo.drizzle.js';
import { LectorDeHistorialDeFiniquitoDrizzle } from '../infraestructura/persistencia/lector-de-historial-de-finiquito.drizzle.js';
import { LectorDeRelacionesPorLiquidarDrizzle } from '../infraestructura/persistencia/lector-de-relaciones-por-liquidar.drizzle.js';
import { LectorDeFiestasDrizzle } from '../infraestructura/persistencia/lector-de-fiestas.drizzle.js';
import { LectorDePersonasDeCalculoDrizzle } from '../infraestructura/persistencia/lector-de-personas-de-calculo.drizzle.js';
import { RegistroDeIntervinientesDrizzle } from '../infraestructura/persistencia/registro-de-intervinientes.drizzle.js';
import { RepositorioDeDatosPatronalesDrizzle } from '../infraestructura/persistencia/repositorio-de-datos-patronales.drizzle.js';
import { RepositorioDePlanillasDrizzle } from '../infraestructura/persistencia/repositorio-de-planillas.drizzle.js';
import { RepositorioDeProvisionesDrizzle } from '../infraestructura/persistencia/repositorio-de-provisiones.drizzle.js';
import { RepositorioDeRecibosDrizzle } from '../infraestructura/persistencia/repositorio-de-recibos.drizzle.js';
import { RepositorioGruposDePagoDrizzle } from '../infraestructura/persistencia/repositorio-grupos-de-pago.drizzle.js';
import { VigenciasDeProvisionesDrizzle } from '../infraestructura/persistencia/repositorio-de-vigencias-de-provisiones.drizzle.js';
import { PoliticasContablesEnConfiguracion } from '../infraestructura/politicas-contables-en-configuracion.js';
import { PoliticasDeFiniquitoEnConfiguracion } from '../infraestructura/politicas-de-finiquito-en-configuracion.js';
import { PoliticasDeLaPlanillaEnConfiguracion } from '../infraestructura/politicas-de-la-planilla-en-configuracion.js';
import { calendarioLaboralDePlanilla, lectorDeCifras } from './cifras.js';
import { ArmadorDeDescuentosDelFiniquito } from '../aplicacion/armador-de-descuentos-del-finiquito.js';
import { DepartamentosDeLocalidadesDrizzle } from '../infraestructura/persistencia/departamentos-de-localidades.drizzle.js';
import { PoliticasDeDescuentosDelFiniquitoEnConfiguracion } from '../infraestructura/politicas-de-descuentos-del-finiquito-en-configuracion.js';
import { CierreDeEmbargosDrizzle } from '../infraestructura/persistencia/cierre-de-embargos.drizzle.js';
import { EmbargosDelFiniquitoDrizzle } from '../infraestructura/persistencia/embargos-del-finiquito.drizzle.js';
import { SinAutorizacionDeAnticipos } from '../infraestructura/sin-autorizacion-de-anticipos.js';
import { rutasDeLasLaboresSinPlanilla } from './labores-sin-planilla.js';
import { controladorDeNovedades } from './novedades.js';
import { rutasDeNovedadesEnExcelComponidas } from './novedades-excel.js';
import { controlDePrestaciones, rutasDeAvisosDelPago } from './prestaciones.js';
import { calculoDeGoces, rutasDelGoceDeVacaciones } from './vacaciones.js';

/** Raíz de composición de las planillas y sus novedades: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeLasPlanillas(): FastifyPluginAsyncZod {
  const planillas = new RepositorioDePlanillasDrizzle();
  const dependencias = dependenciasDeCalculo(planillas);
  const rutasBase = rutasDePlanillasYNovedades(controladorDePlanillas(dependencias), controladorDeNovedades(planillas));
  const rutasDelCalculo = rutasDeCalculo(controladorDeCalculo(dependencias));
  const rutasDeJornadas = rutasDeJornadasDeLaPlanilla(new ConsultarJornadasDeLaPlanilla(dependencias));
  const rutasDeRevision = rutasDeRevisionDeLaPlanilla(new VerRevisionDeLaPlanilla(dependencias));
  return async (app) => {
    await app.register(rutasBase);
    await app.register(rutasDeRevision);
    await app.register(rutasDelCalculo);
    await app.register(rutasDeLasLaboresSinPlanilla());
    await app.register(rutasDeJornadas);
    await app.register(rutasDeNovedadesEnExcelComponidas(planillas));
    await app.register(rutasDeAvisosDelPago());
    await app.register(rutasDelGoceDeVacaciones());
  };
}

/** El cálculo de finiquito: lee a quienes terminaron, su historial y las reglas de la empresa. */
const calculadorDeFiniquito = (conceptos: LectorDeConceptosDeCalculoDrizzle) =>
  new CalculadorDeFiniquito({
    relaciones: new LectorDeRelacionesPorLiquidarDrizzle(),
    historial: new LectorDeHistorialDeFiniquitoDrizzle(),
    conceptos,
    cifras: lectorDeCifras,
    localidades: new DepartamentosDeLocalidadesDrizzle(),
    politicas: new PoliticasDeFiniquitoEnConfiguracion(),
    datosPatronales: new RepositorioDeDatosPatronalesDrizzle(),
    descuentos: new ArmadorDeDescuentosDelFiniquito({
      descuentos: new LectorDeDescuentosDeCalculoDrizzle(),
      cifras: lectorDeCifras,
      localidades: new DepartamentosDeLocalidadesDrizzle(),
      autorizaciones: new SinAutorizacionDeAnticipos(),
      ventanas: new LectorDeOrdinarioDeLaVentanaDrizzle(),
    }),
    politicasDeDescuentos: new PoliticasDeDescuentosDelFiniquitoEnConfiguracion(),
    reloj: dependenciasCompartidas().reloj,
  });

/** El cálculo: lee personas, conceptos y la ley y corre el motor puro. */
function calculadorDeLaPlanilla(
  grupos: RepositorioGruposDePagoDrizzle,
  politicas: PoliticasDeLaPlanillaEnConfiguracion,
) {
  const armador = new ArmadorDeEntradas({
    cifras: lectorDeCifras,
    calendario: calendarioLaboralDePlanilla,
    fiestas: new LectorDeFiestasDrizzle(),
    acumulados: new LectorDeAcumuladosDrizzle(),
    descuentos: new LectorDeDescuentosDeCalculoDrizzle(),
    datosPatronales: new RepositorioDeDatosPatronalesDrizzle(),
  });
  const conceptos = new LectorDeConceptosDeCalculoDrizzle();
  const finiquito = calculadorDeFiniquito(conceptos);
  const personas = new LectorDePersonasDeCalculoDrizzle();
  const conceptosDeLey = new SembrarConceptosDeLey(new RepositorioConceptosDrizzle());
  const comun = { grupos, conceptos, personas, armador, politicas };
  return new CalculadorDeLaPlanilla({ ...comun, finiquito, conceptosDeLey, ...calculoDeGoces(comun) });
}

/** El cálculo de cada recibo, el reparto de sus líneas entre tarjetas y persona, y lo que de él va a Cultivos. */
const calculoYReparto = (grupos: RepositorioGruposDePagoDrizzle, politicas: PoliticasDeLaPlanillaEnConfiguracion) => ({
  calculador: calculadorDeLaPlanilla(grupos, politicas),
  repartidor: new RepartidorDeCostos(new LecturasDelRepartoDrizzle(), new LaboresEnCultivosPorMediador()),
  costoEnCultivos: new CostoEnCultivosPorMediador(),
});

function dependenciasDeCalculo(planillas: RepositorioDePlanillasDrizzle): DependenciasDeCalculo {
  const compartidas = dependenciasCompartidas();
  const grupos = new RepositorioGruposDePagoDrizzle();
  const politicas = new PoliticasDeLaPlanillaEnConfiguracion();
  return {
    ...compartidas,
    planillas,
    grupos,
    consultas: new ConsultasDePlanillasDrizzle(),
    ...calculoYReparto(grupos, politicas),
    politicas,
    recibos: new RepositorioDeRecibosDrizzle(),
    consultasDeRecibos: new ConsultasDeRecibosDrizzle(),
    aprobacion: new ConsultasDeAprobacionDrizzle(),
    cambios: new ConsultasDeCambiosDrizzle(),
    intervinientes: new RegistroDeIntervinientesDrizzle(),
    periodos: new PeriodosContablesEnMediador(),
    eventos: compartidas.publicadorDeEventos,
    provisiones: new RepositorioDeProvisionesDrizzle(),
    politicasContables: new PoliticasContablesEnConfiguracion(new VigenciasDeProvisionesDrizzle()),
    ...cierreDeDescuentos(),
    ...deLosDias(),
    ...controlDePrestaciones(),
  };
}

/** Terminar y reabrir los descuentos que la planilla cubre, con el rastro de cada uno. */
function cierreDeDescuentos() {
  return {
    descuentos: new RepositorioDeDescuentosDrizzle(),
    consultasDeDescuentos: new ConsultasDeDescuentosDrizzle(),
    embargosAlTerminar: new CierreDeEmbargosDrizzle(),
    embargosDelFiniquito: new EmbargosDelFiniquitoDrizzle(),
    politicasDeEmbargos: new PoliticasDeDescuentosDelFiniquitoEnConfiguracion(),
    retenciones: new RetencionesDeLaPlanillaDrizzle(),
    ...remedidaDeDevoluciones(),
  };
}

function controladorDePlanillas(dependencias: DependenciasDeCalculo) {
  return new PlanillasControlador({
    listar: new ListarPlanillas(dependencias),
    obtener: new ObtenerPlanilla(dependencias),
    sugerir: new SugerirPlanilla({ ...dependencias, cargaInicial: new CargaInicialEnMediador() }),
    crear: new CrearPlanilla({ ...dependencias, cargaInicial: new CargaInicialEnMediador() }),
    crearFiniquito: new CrearPlanillaDeFiniquito({
      ...dependencias,
      politicasDeFiniquito: new PoliticasDeFiniquitoEnConfiguracion(),
    }),
    descartar: new DescartarPlanilla(dependencias),
  });
}

function controladorDeCalculo(dependencias: DependenciasDeCalculo) {
  return new CalculoControlador({
    calcular: new CalcularPlanilla(dependencias),
    aprobar: new AprobarPlanilla(dependencias),
    anular: new AnularPlanilla(dependencias),
    volverABorrador: new VolverABorrador(dependencias),
    complementaria: new CrearComplementaria(dependencias),
    ajustarLinea: new AjustarLinea(dependencias),
    recibos: new ListarRecibos(dependencias),
    computos: new ListarComputosDeFiniquito(dependencias),
    cambios: new CambiosDesdeLaUltimaAprobada(dependencias),
  });
}
