import type { DependenciasDePartidas } from '../partidas/dependencias-de-partidas.js';
import type { CatalogoDeReglas } from '../../../dominio/hechos/catalogo-de-reglas.js';
import type {
  CalendarioContable,
  ConsultasDeHechos,
  EventosPorProcesar,
  PartidasDeOrigen,
  PoliticasDeContabilizacion,
  ProveedoresParaPartidas,
  RepositorioDeHechos,
  ResolutorDeEnlaces,
} from '../../puertos/puertos-de-hechos.js';
import type { CargaInicial } from '../../puertos/carga-inicial.js';
import type { LlavesDeEnlaceDeLosModulos } from '../../puertos/enlaces.js';
import type { RepartosDeInventarios } from '../../puertos/repartos-de-inventarios.js';

/** Lo que usan los casos de uso de los hechos: las partidas, los enlaces y la bandeja. */
export interface DependenciasDeHechos extends Pick<
  DependenciasDePartidas,
  'unidadDeTrabajo' | 'auditoria' | 'correlativos' | 'partidas' | 'consultas' | 'periodos' | 'cuentas' | 'inicios'
> {
  hechos: RepositorioDeHechos;
  enlaces: ResolutorDeEnlaces;
  proveedores: ProveedoresParaPartidas;
  origenes: PartidasDeOrigen;
  calendario: CalendarioContable;
  politicas: PoliticasDeContabilizacion;
  catalogo: CatalogoDeReglas;
  pendientes: EventosPorProcesar;
  repartos: RepartosDeInventarios;
  cargaInicial: CargaInicial;
  /** Con qué nombre se conoce la llave de un enlace que falta. */
  llaves: LlavesDeEnlaceDeLosModulos;
}

export interface DependenciasDeConsultaDeHechos {
  unidadDeTrabajo: DependenciasDePartidas['unidadDeTrabajo'];
  consultas: ConsultasDeHechos;
}

/** Cuántos eventos revisa un reproceso de una vez; si quedan más, se vuelve a pedir. */
export const LIMITE_DE_REPROCESO = 2000;
