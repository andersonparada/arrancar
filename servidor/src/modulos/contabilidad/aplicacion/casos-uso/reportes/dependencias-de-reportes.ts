import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CargaInicial } from '../../puertos/carga-inicial.js';
import type { DependenciasDePartidas } from '../partidas/dependencias-de-partidas.js';
import type { SaldosDeLosModulos } from '../../puertos/puertos-de-apertura.js';
import type { ResolutorDeEnlaces } from '../../puertos/puertos-de-hechos.js';
import type {
  ConsultasDelAuxiliar,
  ConsultasDelDiario,
  ConsultasDeHechosSinPartida,
  ConsultasDePartidasPorOrigen,
  ConsultasDeSaldos,
} from '../../puertos/puertos-de-reportes.js';

/** Lo que usan los casos de uso de los reportes: todos leen, ninguno escribe. */
export interface DependenciasDeReportes {
  unidadDeTrabajo: UnidadDeTrabajo;
  diario: ConsultasDelDiario;
  saldos: ConsultasDeSaldos;
  auxiliar: ConsultasDelAuxiliar;
  hechosSinPartida: ConsultasDeHechosSinPartida;
  origenes: ConsultasDePartidasPorOrigen;
  inicios: DependenciasDePartidas['inicios'];
  cargaInicial: CargaInicial;
  /** Lo que dicen los demás módulos de sus saldos (cuadraturas). */
  modulos: SaldosDeLosModulos;
  enlaces: ResolutorDeEnlaces;
  /** Los nombres de los eventos que Contabilidad sabe contabilizar. */
  nombresDeEventos: readonly string[];
}

/** De cuántas líneas puede ser un Mayor o un auxiliar: más allá hay que acotar el rango. */
export const TOPE_DE_LINEAS_DEL_REPORTE = 20000;
