import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ResultadoDeReproceso } from '../../dto/hecho.dto.js';
import type { SaldosDeLosModulos } from '../../puertos/puertos-de-apertura.js';
import type {
  AvisosDeLosModulos,
  ConsultasDelCierre,
  NumeracionDelDiario,
  PeriodosDelCierre,
  PoliticasDelCierre,
  SaldosDePeriodo,
} from '../../puertos/puertos-de-cierre.js';
import type { ModulosActivosDeLaCuentaActual } from '../../puertos/enlaces.js';
import type { ConfiguracionDeMarco, RepositorioDeMarcos } from '../../puertos/puertos-de-marcos.js';
import type { VentasSinFacturaDelMes } from '../../puertos/puertos-de-ventas-sin-factura.js';
import type { ResolutorDeEnlaces } from '../../puertos/puertos-de-hechos.js';
import type { CuentasParaPartidas } from '../../puertos/puertos-de-partidas.js';
import type { RepositorioInicios } from '../../puertos/repositorio-inicios.js';
import type { SaldoDeVariacionEnEspera } from './variacion-en-espera.js';

/** El recurso de la auditoría del cierre y la reapertura de los meses. */
export const RECURSO_DE_PERIODOS = 'contabilidad.periodos';

/** Vuelve a procesar los eventos del registro que no tienen partida (`ReprocesarHechos`, cableado en la composición). */
export interface Reprocesador {
  ejecutar(operador: Operador): Promise<ResultadoDeReproceso>;
}

/** Lo que usan los casos de uso del cierre mensual. */
export interface DependenciasDeCierre {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  inicios: RepositorioInicios;
  periodos: PeriodosDelCierre;
  saldos: SaldosDePeriodo;
  diario: NumeracionDelDiario;
  consultas: ConsultasDelCierre;
  /** Lo que dicen los demás módulos de sus saldos (cuadraturas y pendientes). */
  modulos: SaldosDeLosModulos;
  /** Lo que cada módulo tiene pendiente en el mes. */
  avisosDeModulos: AvisosDeLosModulos;
  politicas: PoliticasDelCierre;
  /** D3: lo que queda sin factura al terminar el mes. */
  ventasSinFactura: VentasSinFacturaDelMes;
  enlaces: ResolutorDeEnlaces;
  cuentas: CuentasParaPartidas;
  reprocesador: Reprocesador;
  /** El marco de cada ejercicio y los módulos activos: avisos de Cultivos en el cierre del ejercicio. */
  marcos: RepositorioDeMarcos;
  configuracionDeMarco: ConfiguracionDeMarco;
  modulosActivos: ModulosActivosDeLaCuentaActual;
  /** Cuánto de la variación agrícola se debe a hechos sin partida (CU-CT-e). */
  variacionEnEspera: SaldoDeVariacionEnEspera;
  /** Los nombres de los eventos que Contabilidad sabe contabilizar. */
  nombresDeEventos: readonly string[];
}
