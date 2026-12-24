import { CorrelativosPostgres } from '../../core/compartido/infraestructura/correlativos-postgres.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import '../../core/contratos/empresas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ArmarAperturasAlCerrarLaCarga } from '../aplicacion/casos-uso/apertura/armar-al-cerrar-la-carga.js';
import { ArmarAperturas } from '../aplicacion/casos-uso/apertura/armar-aperturas.js';
import { CancelarAperturasAlReabrirLaCarga } from '../aplicacion/casos-uso/apertura/cancelar-al-reabrir-la-carga.js';
import { CancelarAperturas } from '../aplicacion/casos-uso/apertura/cancelar-aperturas.js';
import type { DependenciasDeApertura } from '../aplicacion/casos-uso/apertura/dependencias-de-apertura.js';
import { ReprocesarClasificaciones } from '../aplicacion/casos-uso/hechos/reprocesar-clasificaciones.js';
import { RevisarCierreDeCarga } from '../aplicacion/casos-uso/apertura/revisar-cierre-de-carga.js';
import { VistaPreviaDeAperturas } from '../aplicacion/casos-uso/apertura/vista-previa-de-aperturas.js';
import { AnulacionesResueltasDrizzle } from '../infraestructura/persistencia/anulaciones-resueltas.drizzle.js';
import { ModulosApagadosEnRegistro } from '../infraestructura/modulos-apagados-en-registro.js';
import { EventosPorProcesarDrizzle } from '../infraestructura/persistencia/eventos-por-procesar.drizzle.js';
import { dependenciasDeHechos } from './hechos.js';
import { SaldosDeLosModulosEnMediador } from '../infraestructura/saldos-de-los-modulos-en-mediador.js';
import { ConsultasDeAperturaDrizzle } from '../infraestructura/persistencia/consultas-de-apertura.drizzle.js';
import { ConsultasPartidasDrizzle } from '../infraestructura/persistencia/consultas-partidas.drizzle.js';
import { CuentasParaPartidasDrizzle } from '../infraestructura/persistencia/cuentas-para-partidas.drizzle.js';
import { PeriodosDelCierreDrizzle } from '../infraestructura/persistencia/periodos-del-cierre.drizzle.js';
import { RepositorioDeHechosDrizzle } from '../infraestructura/persistencia/repositorio-de-hechos.drizzle.js';
import { RepositorioIniciosDrizzle } from '../infraestructura/persistencia/repositorio-inicios.drizzle.js';
import { RepositorioPartidasDrizzle } from '../infraestructura/persistencia/repositorio-partidas.drizzle.js';
import { RepositorioPeriodosDrizzle } from '../infraestructura/persistencia/repositorio-periodos.drizzle.js';
import { ResolutorDeEnlacesDrizzle } from '../infraestructura/persistencia/resolutor-de-enlaces.drizzle.js';

/** Lo que usan los casos de uso de la apertura, con sus implementaciones concretas. */
export function dependenciasDeApertura(): DependenciasDeApertura {
  const { unidadDeTrabajo, auditoria } = dependenciasCompartidas();
  const partidas = new RepositorioPartidasDrizzle();
  return {
    unidadDeTrabajo,
    auditoria,
    // El número de la partida es del ejercicio: se reinicia cada año sin importar la configuración de la empresa.
    correlativos: new CorrelativosPostgres({ aplica: async () => true }),
    partidas,
    consultas: new ConsultasPartidasDrizzle(),
    periodos: new RepositorioPeriodosDrizzle(),
    periodosDelCierre: new PeriodosDelCierreDrizzle(),
    cuentas: new CuentasParaPartidasDrizzle(),
    inicios: new RepositorioIniciosDrizzle(),
    hechos: new RepositorioDeHechosDrizzle(),
    enlaces: new ResolutorDeEnlacesDrizzle(),
    saldos: new SaldosDeLosModulosEnMediador(),
    apertura: new ConsultasDeAperturaDrizzle(partidas),
    modulosApagados: new ModulosApagadosEnRegistro(),
    pendientes: new EventosPorProcesarDrizzle(),
    resueltas: new AnulacionesResueltasDrizzle(),
    clasificaciones: new ReprocesarClasificaciones(dependenciasDeHechos()),
  };
}

/**
 * Arma y cancela las aperturas de los módulos y escucha la carga inicial: al cerrarla las arma (caso a), al reabrirla las
 * cancela, y responde la revisión previa al cierre con lo que quedaría en la puente.
 */
export function aperturasDelInicio(dependencias: DependenciasDeApertura) {
  const armar = new ArmarAperturas(dependencias);
  const cancelar = new CancelarAperturas(dependencias);
  const alCerrar = new ArmarAperturasAlCerrarLaCarga(dependencias, armar);
  const alReabrir = new CancelarAperturasAlReabrirLaCarga(dependencias, cancelar);
  const revisar = new RevisarCierreDeCarga(dependencias);
  mediador.escuchar('contabilidad', 'empresas.carga_por_cerrar', (aviso, operador) =>
    alCerrar.ejecutar(operador, aviso),
  );
  mediador.escuchar('contabilidad', 'empresas.carga_por_reabrir', (_aviso, operador) => alReabrir.ejecutar(operador));
  mediador.responder('contabilidad', 'empresas.revisar_cierre_de_carga', (datos, operador) =>
    revisar.ejecutar(operador, datos),
  );
  return { armar, cancelar, vistaPrevia: new VistaPreviaDeAperturas(dependencias) };
}
