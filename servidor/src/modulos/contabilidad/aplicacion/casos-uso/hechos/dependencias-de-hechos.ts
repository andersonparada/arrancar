import type { DependenciasDePartidas } from '../partidas/dependencias-de-partidas.js';
import type { CatalogoDeReglas } from '../../../dominio/hechos/catalogo-de-reglas.js';
import type {
  CalendarioContable,
  ConsultasDeHechos,
  EventosPorProcesar,
  PartidasDeOrigen,
  ProveedoresParaPartidas,
  RepositorioDeHechos,
  ResolutorDeEnlaces,
} from '../../puertos/puertos-de-hechos.js';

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
  catalogo: CatalogoDeReglas;
}

export interface DependenciasDeConsultaDeHechos {
  unidadDeTrabajo: DependenciasDePartidas['unidadDeTrabajo'];
  consultas: ConsultasDeHechos;
}

export interface DependenciasDeReproceso extends DependenciasDeHechos {
  pendientes: EventosPorProcesar;
}

/** Cuántos eventos revisa un reproceso de una vez; si quedan más, se vuelve a pedir. */
export const LIMITE_DE_REPROCESO = 2000;
