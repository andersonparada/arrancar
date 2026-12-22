import { mediador } from '../../core/mediador/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularCargoDeDepreciacion } from '../aplicacion/casos-uso/cargos-de-depreciacion/anular-cargo.js';
import {
  ListarCargosDeDepreciacion,
  ObtenerCargoDeDepreciacion,
} from '../aplicacion/casos-uso/cargos-de-depreciacion/consultar-cargos.js';
import type { DependenciasDeCargos } from '../aplicacion/casos-uso/cargos-de-depreciacion/dependencias-de-cargos.js';
import { VetarReaperturaConCargos } from '../aplicacion/casos-uso/avisos/vetar-reapertura-con-cargos.js';
import { ProponerCargosDeDepreciacion } from '../aplicacion/casos-uso/cargos-de-depreciacion/proponer-cargos.js';
import { RegistrarCargosDeDepreciacion } from '../aplicacion/casos-uso/cargos-de-depreciacion/registrar-cargos.js';
import { CargosDeDepreciacionControlador } from '../http/cargos-de-depreciacion.controlador.js';
import { rutasCargosDeDepreciacion } from '../http/cargos-de-depreciacion.rutas.js';
import { ModoAlReabrirEnConfiguracion } from '../infraestructura/modo-al-reabrir-en-configuracion.js';
import { PermisosDelOperadorEnAutorizacion } from '../infraestructura/permisos-del-operador-en-autorizacion.js';
import { CargosVigentesDelMesDrizzle } from '../infraestructura/persistencia/cargos-vigentes-del-mes.drizzle.js';
import { ConfiguracionDeAsignacionesEnConfiguracion } from '../infraestructura/configuracion-de-asignaciones-en-configuracion.js';
import { FechaDeInicioContableEnMediador } from '../infraestructura/fecha-de-inicio-contable-en-mediador.js';
import { DepreciacionEnMediador } from '../infraestructura/depreciacion-en-mediador.js';
import { FechasAbiertasEnContabilidadEInventarios } from '../infraestructura/fechas-abiertas.js';
import { ActivosDeCultivosDrizzle } from '../infraestructura/persistencia/activos-de-cultivos.drizzle.js';
import { AuxiliarDeCostosDrizzle } from '../infraestructura/persistencia/auxiliar-de-costos.drizzle.js';
import { BolsaDeLaLocalidadDrizzle } from '../infraestructura/persistencia/bolsa-de-la-localidad.drizzle.js';
import { ConsultasDeCargosDrizzle } from '../infraestructura/persistencia/consultas-de-cargos.drizzle.js';
import { ReferenciasDeCargosDrizzle } from '../infraestructura/persistencia/referencias-de-cargos.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { RepositorioDeCargosDrizzle } from '../infraestructura/persistencia/repositorio-de-cargos.drizzle.js';

function dependenciasDeCargos(): DependenciasDeCargos {
  const { unidadDeTrabajo, auditoria, reloj, publicadorDeEventos } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    reloj,
    publicadorDeEventos,
    ciclos: new RepositorioCiclosDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    repositorio: new RepositorioDeCargosDrizzle(),
    consultas: new ConsultasDeCargosDrizzle(),
    bolsa: new BolsaDeLaLocalidadDrizzle(),
    depreciacion: new DepreciacionEnMediador(),
    activos: new ActivosDeCultivosDrizzle(),
    fechas: new FechasAbiertasEnContabilidadEInventarios(),
    referencias: new ReferenciasDeCargosDrizzle(),
    fechaDeInicioContable: new FechaDeInicioContableEnMediador(),
    configuracionDeAvisos: new ConfiguracionDeAsignacionesEnConfiguracion(),
  };
}

/**
 * Cultivos escucha `core.eventos_registrados` para vetar (o resolver, según la configuración) la reapertura de un mes de
 * Activos fijos que tiene cargos por depreciación de Cultivos vigentes.
 */
function escucharReaperturaDeActivosFijos(dependencias: DependenciasDeCargos, anular: AnularCargoDeDepreciacion): void {
  const vetar = new VetarReaperturaConCargos({
    unidadDeTrabajo: dependencias.unidadDeTrabajo,
    cargos: new CargosVigentesDelMesDrizzle(),
    modo: new ModoAlReabrirEnConfiguracion(),
    permisos: new PermisosDelOperadorEnAutorizacion(),
    anulador: anular,
  });
  mediador.escuchar('cultivos', 'core.eventos_registrados', (aviso, operador) =>
    vetar.ejecutar(operador, aviso.eventos),
  );
}

/** Raíz de composición de los cargos por depreciación: el único lugar donde se eligen las implementaciones. */
export function rutasDeCargosDeDepreciacion() {
  const dependencias = dependenciasDeCargos();
  const anular = new AnularCargoDeDepreciacion(dependencias);
  escucharReaperturaDeActivosFijos(dependencias, anular);
  return rutasCargosDeDepreciacion(
    new CargosDeDepreciacionControlador({
      listar: new ListarCargosDeDepreciacion(dependencias),
      obtener: new ObtenerCargoDeDepreciacion(dependencias),
      proponer: new ProponerCargosDeDepreciacion(dependencias),
      registrar: new RegistrarCargosDeDepreciacion(dependencias),
      anular,
    }),
  );
}
