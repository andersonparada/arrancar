import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/contabilidad.contratos.js';
import '../../core/contratos/empresas.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import {
  CargarSaldoInicialDelCiclo,
  type DependenciasDeSaldoInicial,
} from '../aplicacion/casos-uso/carga-inicial/cargar-saldo-inicial-del-ciclo.js';
import { CorregirSaldoInicialDelCiclo } from '../aplicacion/casos-uso/carga-inicial/corregir-saldo-inicial-del-ciclo.js';
import { DesligarActivoDePlantacion } from '../aplicacion/casos-uso/carga-inicial/desligar-activo-de-plantacion.js';
import { ObtenerCargaInicialDePlantacion } from '../aplicacion/casos-uso/carga-inicial/obtener-carga-inicial-de-plantacion.js';
import { LigarPlantacionAActivoExistente } from '../aplicacion/casos-uso/carga-inicial/ligar-plantacion-a-activo-existente.js';
import { ObtenerSaldoInicialDelCiclo } from '../aplicacion/casos-uso/carga-inicial/obtener-saldo-inicial-del-ciclo.js';
import { QuitarSaldoInicialDelCiclo } from '../aplicacion/casos-uso/carga-inicial/quitar-saldo-inicial-del-ciclo.js';
import { ResponderLlavesDeEnlaceDeCultivos } from '../aplicacion/casos-uso/carga-inicial/responder-llaves-de-enlace.js';
import { ResponderSaldosDeAuxiliaresDeCultivos } from '../aplicacion/casos-uso/carga-inicial/responder-saldos-de-auxiliares.js';
import { RevisarCierreDeCargaEnCultivos } from '../aplicacion/casos-uso/carga-inicial/revisar-cierre-de-carga.js';
import { ValidarFechaDeInicioEnCultivos } from '../aplicacion/casos-uso/carga-inicial/validar-fecha-de-inicio.js';
import { CargaInicialControlador } from '../http/carga-inicial.controlador.js';
import { rutasCargaInicial } from '../http/carga-inicial.rutas.js';
import { FechaDeInicioContableEnMediador } from '../infraestructura/fecha-de-inicio-contable-en-mediador.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { PermisosDelOperadorEnAutorizacion } from '../infraestructura/permisos-del-operador-en-autorizacion.js';
import { FechasAbiertasEnContabilidadEInventarios } from '../infraestructura/fechas-abiertas.js';
import { CostosDePlanillaDrizzle } from '../infraestructura/persistencia/costos-de-planilla.drizzle.js';
import { DevolucionesDeVariacionDrizzle } from '../infraestructura/persistencia/devoluciones-de-variacion.drizzle.js';
import { ReferenciasDeAplicacionesDrizzle } from '../infraestructura/persistencia/referencias-de-aplicaciones.drizzle.js';
import { ActivosExistentesDrizzle } from '../infraestructura/persistencia/activos-existentes.drizzle.js';
import { AuxiliarDeCostosDrizzle } from '../infraestructura/persistencia/auxiliar-de-costos.drizzle.js';
import { ConsultasDeCargaInicialDrizzle } from '../infraestructura/persistencia/consultas-de-carga-inicial.drizzle.js';
import { ConsultasParaCerrarDrizzle } from '../infraestructura/persistencia/consultas-para-cerrar.drizzle.js';
import { ConsultasPlantacionesDrizzle } from '../infraestructura/persistencia/consultas-plantaciones.drizzle.js';
import { LlavesDeCultivosDrizzle } from '../infraestructura/persistencia/llaves-de-cultivos.drizzle.js';
import { ReferenciasDeSaldoInicialDrizzle } from '../infraestructura/persistencia/referencias-de-saldo-inicial.drizzle.js';
import { RepositorioCiclosDrizzle } from '../infraestructura/persistencia/repositorio-ciclos.drizzle.js';
import { RepositorioPlantacionesDrizzle } from '../infraestructura/persistencia/repositorio-plantaciones.drizzle.js';
import { SaldosDeCultivosDrizzle } from '../infraestructura/persistencia/saldos-de-cultivos.drizzle.js';

function dependenciasDeSaldoInicial(): DependenciasDeSaldoInicial {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  return {
    unidadDeTrabajo,
    auditoria,
    ciclos: new RepositorioCiclosDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    referencias: new ReferenciasDeSaldoInicialDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
    permisos: new PermisosDelOperadorEnAutorizacion(),
  };
}

/** El caso de uso que carga el saldo inicial de un ciclo; también lo usa el Excel de ciclos. */
export function casoDeCargaDeSaldoInicial(): CargarSaldoInicialDelCiclo {
  return new CargarSaldoInicialDelCiclo(dependenciasDeSaldoInicial());
}

/** Lo que hace falta para que al reabrir un ciclo vuelva lo que estaba en variación. */
function paraDevolverLaVariacion() {
  return {
    publicadorDeEventos: dependenciasCompartidas().publicadorDeEventos,
    devoluciones: new DevolucionesDeVariacionDrizzle(),
    costosDePlanilla: new CostosDePlanillaDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    fechas: new FechasAbiertasEnContabilidadEInventarios(),
    referencias: new ReferenciasDeAplicacionesDrizzle(),
  };
}

/** Los casos de uso que corrigen la carga: corregir y quitar el saldo inicial, y desligar el activo de una plantación. */
function correcciones() {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  return {
    corregirSaldo: new CorregirSaldoInicialDelCiclo(dependenciasDeSaldoInicial()),
    quitarSaldo: new QuitarSaldoInicialDelCiclo(dependenciasDeSaldoInicial()),
    desligarActivo: new DesligarActivoDePlantacion({
      unidadDeTrabajo,
      auditoria,
      plantaciones: new RepositorioPlantacionesDrizzle(),
      consultasDePlantaciones: new ConsultasPlantacionesDrizzle(),
      ciclos: new RepositorioCiclosDrizzle(),
      costos: new ConsultasParaCerrarDrizzle(),
      activosExistentes: new ActivosExistentesDrizzle(),
      cargaInicial: new CargaInicialEnMediador(),
      ...paraDevolverLaVariacion(),
    }),
  };
}

function ligadura(): LigarPlantacionAActivoExistente {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  return new LigarPlantacionAActivoExistente({
    unidadDeTrabajo,
    auditoria,
    plantaciones: new RepositorioPlantacionesDrizzle(),
    consultasDePlantaciones: new ConsultasPlantacionesDrizzle(),
    ciclos: new RepositorioCiclosDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    activos: new ActivosExistentesDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
  });
}

function cargaDePlantacion(): ObtenerCargaInicialDePlantacion {
  const activos = new ActivosExistentesDrizzle();
  return new ObtenerCargaInicialDePlantacion({
    unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
    consultasDePlantaciones: new ConsultasPlantacionesDrizzle(),
    ciclos: new RepositorioCiclosDrizzle(),
    auxiliar: new AuxiliarDeCostosDrizzle(),
    costos: new ConsultasParaCerrarDrizzle(),
    activosExistentes: activos,
    activosLigables: activos,
    cargaInicial: new CargaInicialEnMediador(),
    permisos: new PermisosDelOperadorEnAutorizacion(),
  });
}

/** Lo que Cultivos responde a Contabilidad y a Empresas, y lo que escucha de Empresas. */
function registrarEnElMediador(): void {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  const consultas = new ConsultasDeCargaInicialDrizzle();
  const saldos = new SaldosDeCultivosDrizzle();
  const permisos = new PermisosDelOperadorEnAutorizacion();
  const revisar = new RevisarCierreDeCargaEnCultivos({ unidadDeTrabajo, consultas, saldos, permisos });
  const responderSaldos = new ResponderSaldosDeAuxiliaresDeCultivos({ saldos, permisos });
  const responderLlaves = new ResponderLlavesDeEnlaceDeCultivos(new LlavesDeCultivosDrizzle());
  const validarFecha = new ValidarFechaDeInicioEnCultivos({
    unidadDeTrabajo,
    consultas,
    fechaDeInicioContable: new FechaDeInicioContableEnMediador(),
  });
  mediador.responder('cultivos', 'empresas.revisar_cierre_de_carga', (datos, operador) =>
    revisar.ejecutar(operador, datos),
  );
  mediador.responder('cultivos', 'contabilidad.saldos_de_auxiliares', (datos, operador) =>
    responderSaldos.ejecutar(operador, datos),
  );
  mediador.responder('cultivos', 'contabilidad.llaves_de_enlace', (datos) => responderLlaves.ejecutar(datos));
  mediador.escuchar('cultivos', 'empresas.fecha_de_inicio_por_cambiar', (aviso, operador) =>
    validarFecha.ejecutar(operador, aviso),
  );
}

/** Raíz de composición de la carga inicial: sus rutas, y lo que Cultivos responde y escucha por el mediador. */
export function rutasDeCargaInicial(): FastifyPluginAsync {
  registrarEnElMediador();
  return rutasCargaInicial(
    new CargaInicialControlador({
      cargarSaldo: casoDeCargaDeSaldoInicial(),
      obtenerSaldo: new ObtenerSaldoInicialDelCiclo(dependenciasDeSaldoInicial()),
      ligarActivo: ligadura(),
      obtenerDePlantacion: cargaDePlantacion(),
      ...correcciones(),
    }),
  );
}
