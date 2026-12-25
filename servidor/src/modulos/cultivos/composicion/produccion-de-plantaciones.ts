import '../../core/contratos/cultivos-cierres.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularInicioDeProduccion } from '../aplicacion/casos-uso/plantaciones/anular-inicio-de-produccion.js';
import type { DependenciasDeProduccion } from '../aplicacion/casos-uso/plantaciones/dependencias-de-produccion.js';
import { IniciarProduccion } from '../aplicacion/casos-uso/plantaciones/iniciar-produccion.js';
import { RetirarPlantacion } from '../aplicacion/casos-uso/plantaciones/retirar-plantacion.js';
import { ProduccionDePlantacionesControlador } from '../http/produccion-de-plantaciones.controlador.js';
import { rutasProduccionDePlantaciones } from '../http/produccion-de-plantaciones.rutas.js';
import { ActivosDePlantacionesEnMediador } from '../infraestructura/activos-de-plantaciones-en-mediador.js';
import { FechasAbiertasEnContabilidadEInventarios } from '../infraestructura/fechas-abiertas.js';
import { ManoDeObraEnMediador } from '../infraestructura/mano-de-obra-en-mediador.js';
import { ActivosExistentesDrizzle } from '../infraestructura/persistencia/activos-existentes.drizzle.js';
import { AuxiliarDeCostosDrizzle } from '../infraestructura/persistencia/auxiliar-de-costos.drizzle.js';
import { ConsultasParaCerrarDrizzle } from '../infraestructura/persistencia/consultas-para-cerrar.drizzle.js';
import { CostosDePlanillaDrizzle } from '../infraestructura/persistencia/costos-de-planilla.drizzle.js';
import { DevolucionesDeVariacionDrizzle } from '../infraestructura/persistencia/devoluciones-de-variacion.drizzle.js';
import { ReferenciasDeAplicacionesDrizzle } from '../infraestructura/persistencia/referencias-de-aplicaciones.drizzle.js';
import { ConsultasPlantacionesDrizzle } from '../infraestructura/persistencia/consultas-plantaciones.drizzle.js';
import { RepartosSinElCicloDrizzle } from '../infraestructura/persistencia/repartos-sin-el-ciclo.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { RepositorioPlantacionesDrizzle } from '../infraestructura/persistencia/repositorio-plantaciones.drizzle.js';

function dependenciasDeProduccion(): DependenciasDeProduccion {
  const { unidadDeTrabajo, auditoria, reloj, publicadorDeEventos } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    publicadorDeEventos,
    plantaciones: new RepositorioPlantacionesDrizzle(),
    consultasDePlantaciones: new ConsultasPlantacionesDrizzle(),
    ciclos: new RepositorioCiclosDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    costos: new ConsultasParaCerrarDrizzle(),
    fechas: new FechasAbiertasEnContabilidadEInventarios(),
    manoDeObra: new ManoDeObraEnMediador(),
    activos: new ActivosDePlantacionesEnMediador(),
    activosExistentes: new ActivosExistentesDrizzle(),
    repartos: new RepartosSinElCicloDrizzle(),
    devoluciones: new DevolucionesDeVariacionDrizzle(),
    costosDePlanilla: new CostosDePlanillaDrizzle(),
    referencias: new ReferenciasDeAplicacionesDrizzle(),
  };
}

/** Raíz de composición del paso a producción y el retiro de las plantaciones: aquí se eligen las implementaciones. */
export function rutasDeProduccionDePlantaciones() {
  const dependencias = dependenciasDeProduccion();
  return rutasProduccionDePlantaciones(
    new ProduccionDePlantacionesControlador({
      iniciar: new IniciarProduccion(dependencias),
      anularInicio: new AnularInicioDeProduccion(dependencias),
      retirar: new RetirarPlantacion(dependencias),
    }),
  );
}
