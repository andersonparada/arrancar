import type { FastifyPluginAsync } from 'fastify';
import '../../core/contratos/contabilidad.contratos.js';
import '../../core/contratos/empresas.contratos.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { mediador } from '../../core/mediador/contexto.js';
import {
  CargarSaldoInicialDelCiclo,
  type DependenciasDeSaldoInicial,
} from '../aplicacion/casos-uso/carga-inicial/cargar-saldo-inicial-del-ciclo.js';
import { LigarPlantacionAActivoExistente } from '../aplicacion/casos-uso/carga-inicial/ligar-plantacion-a-activo-existente.js';
import { ResponderLlavesDeEnlaceDeCultivos } from '../aplicacion/casos-uso/carga-inicial/responder-llaves-de-enlace.js';
import { ResponderSaldosDeAuxiliaresDeCultivos } from '../aplicacion/casos-uso/carga-inicial/responder-saldos-de-auxiliares.js';
import { RevisarCierreDeCargaEnCultivos } from '../aplicacion/casos-uso/carga-inicial/revisar-cierre-de-carga.js';
import { ValidarFechaDeInicioEnCultivos } from '../aplicacion/casos-uso/carga-inicial/validar-fecha-de-inicio.js';
import { CargaInicialControlador } from '../http/carga-inicial.controlador.js';
import { rutasCargaInicial } from '../http/carga-inicial.rutas.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { PermisosDelOperadorEnAutorizacion } from '../infraestructura/permisos-del-operador-en-autorizacion.js';
import { ActivosExistentesDrizzle } from '../infraestructura/persistencia/activos-existentes.drizzle.js';
import { AuxiliarDeCostosDrizzle } from '../infraestructura/persistencia/auxiliar-de-costos.drizzle.js';
import { ConsultasDeCargaInicialDrizzle } from '../infraestructura/persistencia/consultas-de-carga-inicial.drizzle.js';
import { ConsultasPlantacionesDrizzle } from '../infraestructura/persistencia/consultas-plantaciones.drizzle.js';
import { LlavesDeCultivosDrizzle } from '../infraestructura/persistencia/llaves-de-cultivos.drizzle.js';
import { ReferenciasDeLaboresDrizzle } from '../infraestructura/persistencia/referencias-de-labores.drizzle.js';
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
    referencias: new ReferenciasDeLaboresDrizzle(),
    cargaInicial: new CargaInicialEnMediador(),
    permisos: new PermisosDelOperadorEnAutorizacion(),
  };
}

/** El caso de uso que carga el saldo inicial de un ciclo; también lo usa el Excel de ciclos. */
export function casoDeCargaDeSaldoInicial(): CargarSaldoInicialDelCiclo {
  return new CargarSaldoInicialDelCiclo(dependenciasDeSaldoInicial());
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

/** Lo que Cultivos responde a Contabilidad y a Empresas, y lo que escucha de Empresas. */
function registrarEnElMediador(): void {
  const { unidadDeTrabajo } = dependenciasCompartidas();
  const consultas = new ConsultasDeCargaInicialDrizzle();
  const saldos = new SaldosDeCultivosDrizzle();
  const revisar = new RevisarCierreDeCargaEnCultivos({ unidadDeTrabajo, consultas, saldos });
  const responderSaldos = new ResponderSaldosDeAuxiliaresDeCultivos(saldos);
  const responderLlaves = new ResponderLlavesDeEnlaceDeCultivos(new LlavesDeCultivosDrizzle());
  const validarFecha = new ValidarFechaDeInicioEnCultivos({ unidadDeTrabajo, consultas });
  mediador.responder('cultivos', 'empresas.revisar_cierre_de_carga', (datos, operador) =>
    revisar.ejecutar(operador, datos),
  );
  mediador.responder('cultivos', 'contabilidad.saldos_de_auxiliares', (datos) => responderSaldos.ejecutar(datos));
  mediador.responder('cultivos', 'contabilidad.llaves_de_enlace', (datos) => responderLlaves.ejecutar(datos));
  mediador.escuchar('cultivos', 'empresas.fecha_de_inicio_por_cambiar', (aviso, operador) =>
    validarFecha.ejecutar(operador, aviso),
  );
}

/** Raíz de composición de la carga inicial: sus rutas, y lo que Cultivos responde y escucha por el mediador. */
export function rutasDeCargaInicial(): FastifyPluginAsync {
  registrarEnElMediador();
  return rutasCargaInicial(
    new CargaInicialControlador({ cargarSaldo: casoDeCargaDeSaldoInicial(), ligarActivo: ligadura() }),
  );
}
