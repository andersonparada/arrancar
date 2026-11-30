import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { DocumentoNoEditable } from '../../../dominio/errores.js';
import { dtoDeFila, type DocumentoPorCobrarDto } from '../../dto/documento-por-cobrar.dto.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';

/** Lo que necesitan los casos de uso que leen documentos. */
export interface DependenciasDeConsultas {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeDocumentos;
  reloj: Reloj;
}

/** Lo que necesitan los que además los cambian. */
export interface DependenciasDeEdicion extends DependenciasDeConsultas {
  documentos: RepositorioDeDocumentos;
}

/** @throws RecursoNoEncontrado si no existe o es de otra empresa. */
export async function documentoBloqueado(
  documentos: RepositorioDeDocumentos,
  id: string,
  bloquear = true,
): Promise<DocumentoPorCobrar> {
  const documento = await documentos.buscarPorId(id, bloquear);
  if (!documento) throw new RecursoNoEncontrado('El documento');
  return documento;
}

/** Solo un cargo vigente se edita (vencimiento y contraseña del cliente). @throws DocumentoNoEditable. */
export function exigirCargoVigente(documento: DocumentoPorCobrar, etiqueta: string): void {
  if (documento.clase !== 'cargo') {
    throw new DocumentoNoEditable(`El documento ${etiqueta} es un abono: no vence ni lleva contraseña del cliente.`);
  }
  if (documento.estado !== 'vigente') {
    throw new DocumentoNoEditable(`El documento ${etiqueta} ya no está vigente.`);
  }
}

/** El documento como lo ve la pantalla, con su cliente y su saldo. @throws RecursoNoEncontrado si no existe. */
export async function dtoDelDocumento(
  { consultas, reloj }: DependenciasDeConsultas,
  operador: Operador,
  id: string,
): Promise<DocumentoPorCobrarDto> {
  const fila = await consultas.buscar(id);
  if (!fila) throw new RecursoNoEncontrado('El documento');
  return dtoDeFila(fila, await reloj.hoy(operador));
}
