import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DocumentosProtegidos } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { AutorizacionesDeCaja } from '../../puertos/puertos-de-autorizaciones.js';
import type {
  LecturaDeNotasParaLigar,
  OrdenDeDepositoDeCajaAlBanco,
} from '../../puertos/puertos-de-deposito-de-caja.js';
import type { ControlesDeCaja } from '../../puertos/puertos-de-arqueos.js';
import type { ConsultasDeCajas } from '../../puertos/puertos-de-cajas.js';
import type {
  CatalogoDeCaja,
  ComprobantesDeMovimientos,
  ComprasDeInventarioDesdeCaja,
  ConsultasDeMovimientos,
  FuncionesDeEmpresa,
  RepositorioDeMovimientos,
} from '../../puertos/puertos-de-movimientos.js';
import type { RepositorioDeTurnos } from '../../puertos/puertos-de-turnos.js';
import type { Autorizantes } from '../autorizaciones/autorizantes.js';

/** La clave del correlativo de los movimientos de caja (`core.correlativos`). */
export const CORRELATIVO_DE_MOVIMIENTOS = 'cuentas-por-cobrar.movimientos';

/** El recurso con que se audita cada anulación. */
export const RECURSO_DE_MOVIMIENTOS = 'cuentas-por-cobrar.movimientos';

/** Lo que usan los casos de uso de los movimientos de caja. */
export interface DependenciasDeMovimientos {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  documentos: DocumentosProtegidos;
  comprobantes: ComprobantesDeMovimientos;
  permisosDeUsuario: PermisosDeUsuario;
  turnos: RepositorioDeTurnos;
  movimientos: RepositorioDeMovimientos;
  consultas: ConsultasDeMovimientos;
  cajas: ConsultasDeCajas;
  catalogo: CatalogoDeCaja;
  controles: ControlesDeCaja;
  funciones: FuncionesDeEmpresa;
  autorizaciones: AutorizacionesDeCaja;
  autorizantes: Autorizantes;
  compras: ComprasDeInventarioDesdeCaja;
  /** Las notas de Bancos que se pueden ligar a un depósito (VCJ-10). */
  notasDeBancos: LecturaDeNotasParaLigar;
  /** La orden a Bancos que registra la nota del depósito. */
  ordenesAlBanco: OrdenDeDepositoDeCajaAlBanco;
}

/** Lo que usan los casos de uso que solo leen. */
export type DependenciasDeLecturaDeMovimientos = Pick<DependenciasDeMovimientos, 'unidadDeTrabajo' | 'consultas'>;
