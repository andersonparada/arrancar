import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type {
  AuxiliaresDeLineas,
  ConfiguracionDePartidas,
  ConsultasPartidas,
  CuentasParaPartidas,
  RepositorioPartidas,
  RepositorioPeriodos,
  VerificadorDeAuxiliares,
} from '../../puertos/puertos-de-partidas.js';
import type { RepositorioInicios } from '../../puertos/repositorio-inicios.js';

/** El recurso de la auditoría de las partidas, el `recurso_dueno` de sus respaldos y la clave de su correlativo. */
export const RECURSO_DE_PARTIDAS = 'contabilidad.partidas';

/** Lo que usan los casos de uso de las partidas. */
export interface DependenciasDePartidas {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  /** Siempre reinicia el número cada año (el correlativo del Diario es por ejercicio). */
  correlativos: Correlativos;
  reloj: Reloj;
  documentos: DocumentosProtegidos;
  partidas: RepositorioPartidas;
  consultas: ConsultasPartidas;
  periodos: RepositorioPeriodos;
  cuentas: CuentasParaPartidas;
  auxiliares: VerificadorDeAuxiliares;
  inicios: RepositorioInicios;
  configuracion: ConfiguracionDePartidas;
}

export type { AuxiliaresDeLineas };
