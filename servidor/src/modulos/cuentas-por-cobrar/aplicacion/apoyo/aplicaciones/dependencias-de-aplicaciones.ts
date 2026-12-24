import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { CabidaDeMovimientos } from '../../puertos/puertos-de-castigos.js';
import type { ConsultasDeDocumentos, FilaDeDocumento } from '../../puertos/puertos-de-consultas.js';
import type {
  ConsultasDeAplicaciones,
  LibroDeVentasProcesado,
  RepositorioDeAplicaciones,
  SaldosAlCorte,
} from '../../puertos/puertos-de-aplicaciones.js';
import type { LiberacionesDeSaldo } from '../../puertos/puertos-de-devoluciones.js';
import type { MovimientosDeDocumentos, RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { CargaInicial } from '../../puertos/puertos-de-saldos-iniciales.js';

/** El recurso con que se audita quitar una aplicación. */
export const RECURSO_DE_APLICACIONES = 'cuentas-por-cobrar.aplicaciones-de-abonos';

/** Lo que necesita aplicar un abono a mano. */
export interface DependenciasDeAplicar {
  guardia: GuardiaDeFunciones;
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  aplicaciones: RepositorioDeAplicaciones;
  libro: LibroDeVentasProcesado;
  liberaciones: LiberacionesDeSaldo;
  reloj: Reloj;
  cargaInicial: CargaInicial;
  cabida: CabidaDeMovimientos;
}

/** Lo que necesita quitar una aplicación. */
export interface DependenciasDeQuitar {
  guardia: GuardiaDeFunciones;
  documentos: RepositorioDeDocumentos;
  aplicaciones: RepositorioDeAplicaciones;
  movimientos: MovimientosDeDocumentos;
  libro: LibroDeVentasProcesado;
  auditoria: Auditoria;
  reloj: Reloj;
  cargaInicial: CargaInicial;
}

/** Lo que necesita leer aplicaciones y saldos. */
export interface DependenciasDeLeer {
  guardia: GuardiaDeFunciones;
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
