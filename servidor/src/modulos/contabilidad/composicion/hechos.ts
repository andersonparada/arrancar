import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { CorrelativosPostgres } from '../../core/compartido/infraestructura/correlativos-postgres.js';
import '../../core/contratos/core.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ListarHechos } from '../aplicacion/casos-uso/hechos/consultar-hechos.js';
import type { DependenciasDeHechos } from '../aplicacion/casos-uso/hechos/dependencias-de-hechos.js';
import { ProcesarEventos } from '../aplicacion/casos-uso/hechos/procesar-eventos.js';
import { ResolverHecho } from '../aplicacion/casos-uso/hechos/resolver-hecho.js';
import { ReprocesarHechos } from '../aplicacion/casos-uso/hechos/reprocesar-hechos.js';
import { catalogoDeReglasDeContabilizacion } from '../dominio/hechos/reglas-de-contabilizacion.js';
import { HechosControlador } from '../http/hechos.controlador.js';
import { rutasHechos } from '../http/hechos.rutas.js';
import { CargaInicialEnMediador } from '../infraestructura/carga-inicial-en-mediador.js';
import { LlavesDeEnlaceEnMediador } from '../infraestructura/llaves-de-enlace-en-mediador.js';
import { CalendarioContableDrizzle } from '../infraestructura/persistencia/calendario-contable.drizzle.js';
import { ConsultasPartidasDrizzle } from '../infraestructura/persistencia/consultas-partidas.drizzle.js';
import { CuentasParaPartidasDrizzle } from '../infraestructura/persistencia/cuentas-para-partidas.drizzle.js';
import { EventosPorProcesarDrizzle } from '../infraestructura/persistencia/eventos-por-procesar.drizzle.js';
import { PartidasDeOrigenDrizzle } from '../infraestructura/persistencia/partidas-de-origen.drizzle.js';
import { PoliticasDeContabilizacionEnConfiguracion } from '../infraestructura/politicas-de-contabilizacion-en-configuracion.js';
import { ProveedoresParaPartidasDrizzle } from '../infraestructura/persistencia/proveedores-para-partidas.drizzle.js';
import {
  ConsultasDeHechosDrizzle,
  RepositorioDeHechosDrizzle,
} from '../infraestructura/persistencia/repositorio-de-hechos.drizzle.js';
import { RepositorioIniciosDrizzle } from '../infraestructura/persistencia/repositorio-inicios.drizzle.js';
import { RepositorioPartidasDrizzle } from '../infraestructura/persistencia/repositorio-partidas.drizzle.js';
import { RepositorioPeriodosDrizzle } from '../infraestructura/persistencia/repositorio-periodos.drizzle.js';
import { RepartosDeInventariosEnMediador } from '../infraestructura/repartos-de-inventarios-en-mediador.js';
import { ResolutorDeEnlacesDrizzle } from '../infraestructura/persistencia/resolutor-de-enlaces.drizzle.js';

/** Lo que usan los casos de uso de los hechos; también el cierre mensual, que reprocesa antes de revisar. */
export function dependenciasDeHechos(): DependenciasDeHechos {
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
    cuentas: new CuentasParaPartidasDrizzle(),
    inicios: new RepositorioIniciosDrizzle(),
    hechos: new RepositorioDeHechosDrizzle(),
    enlaces: new ResolutorDeEnlacesDrizzle(),
    proveedores: new ProveedoresParaPartidasDrizzle(),
    origenes: new PartidasDeOrigenDrizzle(partidas),
    calendario: new CalendarioContableDrizzle(),
    politicas: new PoliticasDeContabilizacionEnConfiguracion(),
    catalogo: catalogoDeReglasDeContabilizacion(),
    pendientes: new EventosPorProcesarDrizzle(),
    repartos: new RepartosDeInventariosEnMediador(),
    cargaInicial: new CargaInicialEnMediador(),
    llaves: new LlavesDeEnlaceEnMediador(),
  };
}

/**
 * Raíz de composición de los hechos: Contabilidad escucha `core.eventos_registrados` (el aviso llega dentro de la
 * transacción de quien publicó) y ofrece la bandeja y el reproceso.
 */
export function rutasDeHechos() {
  const base = dependenciasDeHechos();
  const procesar = new ProcesarEventos(base);
  mediador.escuchar('contabilidad', 'core.eventos_registrados', (aviso, operador) =>
    procesar.ejecutar(operador, aviso.eventos),
  );
  return rutasHechos(
    new HechosControlador({
      listar: new ListarHechos({ unidadDeTrabajo: base.unidadDeTrabajo, consultas: new ConsultasDeHechosDrizzle() }),
      reprocesar: new ReprocesarHechos(base),
      resolver: new ResolverHecho(base),
    }),
  );
}
