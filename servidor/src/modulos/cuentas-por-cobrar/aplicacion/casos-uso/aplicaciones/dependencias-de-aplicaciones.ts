import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ConsultasDeDocumentos, FilaDeDocumento } from '../../puertos/puertos-de-consultas.js';
import type {
  ConsultasDeAplicaciones,
  LibroDeVentasProcesado,
  RepositorioDeAplicaciones,
  SaldosAlCorte,
} from '../../puertos/puertos-de-aplicaciones.js';
import type { MovimientosDeDocumentos, RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';

/** El recurso con que se audita quitar una aplicación. */
export const RECURSO_DE_APLICACIONES = 'cuentas-por-cobrar.aplicaciones-de-abonos';

/** Lo que necesita aplicar un abono a mano. */
export interface DependenciasDeAplicar {
  unidadDeTrabajo: UnidadDeTrabajo;
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  aplicaciones: RepositorioDeAplicaciones;
  libro: LibroDeVentasProcesado;
  reloj: Reloj;
}

/** Lo que necesita quitar una aplicación. */
export interface DependenciasDeQuitar {
  unidadDeTrabajo: UnidadDeTrabajo;
  documentos: RepositorioDeDocumentos;
  aplicaciones: RepositorioDeAplicaciones;
  movimientos: MovimientosDeDocumentos;
  libro: LibroDeVentasProcesado;
  auditoria: Auditoria;
}

/** Lo que necesita leer aplicaciones y saldos. */
export interface DependenciasDeLeer {
  unidadDeTrabajo: UnidadDeTrabajo;
  documentos: RepositorioDeDocumentos;
  aplicaciones: ConsultasDeAplicaciones;
  saldos: SaldosAlCorte;
  reloj: Reloj;
}

/** La fila de un documento con sus saldos. @throws RecursoNoEncontrado si no existe o es de otra empresa. */
export async function filaExistente(consultas: ConsultasDeDocumentos, id: string): Promise<FilaDeDocumento> {
  const fila = await consultas.buscar(id);
  if (!fila) throw new RecursoNoEncontrado('El documento');
  return fila;
}
