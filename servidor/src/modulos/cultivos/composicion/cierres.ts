import '../../core/contratos/cultivos-cierres.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ComprobadorDeReapertura } from '../aplicacion/casos-uso/cierres/comprobador-de-reapertura.js';
import { piezasDeSiembras } from './siembras.js';
import { CerrarCiclo } from '../aplicacion/casos-uso/cierres/cerrar-ciclo.js';
import type { DependenciasDeCierres } from '../aplicacion/casos-uso/cierres/dependencias-de-cierres.js';
import { ObtenerCierre } from '../aplicacion/casos-uso/cierres/obtener-cierre.js';
import { ProponerCierre } from '../aplicacion/casos-uso/cierres/proponer-cierre.js';
import { ReabrirCiclo } from '../aplicacion/casos-uso/cierres/reabrir-ciclo.js';
import { RevisorDeRentaDelCierre } from '../aplicacion/casos-uso/cierres/revisor-de-renta-del-cierre.js';
import { CierresControlador } from '../http/cierres.controlador.js';
import { rutasCierres } from '../http/cierres.rutas.js';
import { AjusteDeCierreEnMediador } from '../infraestructura/ajuste-de-cierre-en-mediador.js';
import { ConfiguracionDeCierreEnConfiguracion } from '../infraestructura/configuracion-de-cierre-en-configuracion.js';
import { ConfiguracionDeRentaEnConfiguracion } from '../infraestructura/configuracion-de-renta-en-configuracion.js';
import { FechasAbiertasEnContabilidadEInventarios } from '../infraestructura/fechas-abiertas.js';
import { ManoDeObraEnMediador } from '../infraestructura/mano-de-obra-en-mediador.js';
import { ParcelasEnMediador } from '../infraestructura/parcelas-en-mediador.js';
import { ContratosDeRentaEnMediador } from '../infraestructura/renta-en-especie-en-mediador.js';
import { AuxiliarDeCostosDrizzle } from '../infraestructura/persistencia/auxiliar-de-costos.drizzle.js';
import { ConsultasCiclosDrizzle } from '../infraestructura/persistencia/consultas-ciclos.drizzle.js';
import { ConsultasDeCierresDrizzle } from '../infraestructura/persistencia/consultas-de-cierres.drizzle.js';
import { ConsultasParaCerrarDrizzle } from '../infraestructura/persistencia/consultas-para-cerrar.drizzle.js';
import { CosechadoParaRentaDrizzle } from '../infraestructura/persistencia/cosechado-para-renta.drizzle.js';
import { RentasDelCicloDrizzle } from '../infraestructura/persistencia/rentas-del-ciclo.drizzle.js';
import { RepartosSinElCicloDrizzle } from '../infraestructura/persistencia/repartos-sin-el-ciclo.drizzle.js';
import { ConsultasPlantacionesDrizzle } from '../infraestructura/persistencia/consultas-plantaciones.drizzle.js';
import { RepositorioPlantacionesDrizzle } from '../infraestructura/persistencia/repositorio-plantaciones.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { CostosDePlanillaDrizzle } from '../infraestructura/persistencia/costos-de-planilla.drizzle.js';
import { DevolucionesDeVariacionDrizzle } from '../infraestructura/persistencia/devoluciones-de-variacion.drizzle.js';
import { ReferenciasDeAplicacionesDrizzle } from '../infraestructura/persistencia/referencias-de-aplicaciones.drizzle.js';
import { RepositorioDeCierresDrizzle } from '../infraestructura/persistencia/repositorio-de-cierres.drizzle.js';

/** El revisor de la renta en porcentaje contra la cosecha real: lo usan el cierre y la anulación de una cosecha. */
export function revisorDeRenta(): RevisorDeRentaDelCierre {
  return new RevisorDeRentaDelCierre({
    rentas: new RentasDelCicloDrizzle(),
    contratos: new ContratosDeRentaEnMediador(),
    cosechado: new CosechadoParaRentaDrizzle(),
    politica: new ConfiguracionDeRentaEnConfiguracion(),
    parcelas: new ParcelasEnMediador(),
  });
}

/** Lo que el cierre pide a otros módulos y a la configuración. */
function loQuePideAOtros() {
  return {
    inventario: new AjusteDeCierreEnMediador(),
    fechas: new FechasAbiertasEnContabilidadEInventarios(),
    configuracion: new ConfiguracionDeCierreEnConfiguracion(),
    manoDeObra: new ManoDeObraEnMediador(),
  };
}

function dependenciasDeCierres(): DependenciasDeCierres {
  const { unidadDeTrabajo, auditoria, reloj, publicadorDeEventos } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    publicadorDeEventos,
    ciclos: new RepositorioCiclosDrizzle(),
    plantaciones: new RepositorioPlantacionesDrizzle(),
    consultasDePlantaciones: new ConsultasPlantacionesDrizzle(),
    consultasDeCiclos: new ConsultasCiclosDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    repositorio: new RepositorioDeCierresDrizzle(),
    consultas: new ConsultasDeCierresDrizzle(),
    costos: new ConsultasParaCerrarDrizzle(),
    ...loQuePideAOtros(),
    renta: revisorDeRenta(),
    reapertura: comprobadorDeReapertura(),
    repartos: new RepartosSinElCicloDrizzle(),
    devoluciones: new DevolucionesDeVariacionDrizzle(),
    costosDePlanilla: new CostosDePlanillaDrizzle(),
    referencias: new ReferenciasDeAplicacionesDrizzle(),
  };
}

function comprobadorDeReapertura(): ComprobadorDeReapertura {
  const { validador, ocupacion, parcelas } = piezasDeSiembras();
  return new ComprobadorDeReapertura({
    validador,
    ocupacion,
    parcelas,
    configuracion: new ConfiguracionDeCierreEnConfiguracion(),
  });
}

/** Raíz de composición del cierre y la reapertura: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeCierres() {
  const dependencias = dependenciasDeCierres();
  return rutasCierres(
    new CierresControlador({
      cerrar: new CerrarCiclo(dependencias),
      reabrir: new ReabrirCiclo(dependencias),
      obtener: new ObtenerCierre(dependencias),
      proponer: new ProponerCierre(dependencias),
    }),
  );
}
