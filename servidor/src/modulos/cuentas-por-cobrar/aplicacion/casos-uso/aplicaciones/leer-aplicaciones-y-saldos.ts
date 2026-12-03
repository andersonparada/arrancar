import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CorteFuturo } from '../../../dominio/errores-de-aplicaciones.js';
import { resumirSaldos } from '../../../dominio/saldos.js';
import {
  dtoDeAplicacionConDocumentos,
  dtoDeSaldosDelCliente,
  type AplicacionConDocumentosDto,
  type SaldosDelClienteDto,
} from '../../dto/aplicaciones.dto.js';
import { documentoBloqueado } from '../documentos/dependencias-de-documentos.js';
import type { DependenciasDeLeer } from './dependencias-de-aplicaciones.js';

/** Las aplicaciones vigentes de un documento: las que hizo un abono o las que recibió un cargo. */
export class ListarAplicacionesDeDocumento {
  constructor(private readonly dependencias: DependenciasDeLeer) {}

  /** @throws RecursoNoEncontrado si el documento no existe. */
  ejecutar(operador: Operador, documentoId: string): Promise<AplicacionConDocumentosDto[]> {
    const { unidadDeTrabajo, aplicaciones, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const documento = await documentoBloqueado(documentos, documentoId, false);
      return (await aplicaciones.vigentesDe(documento)).map(dtoDeAplicacionConDocumentos);
    });
  }
}

/**
 * Lo que el cliente debe, lo que tiene a favor y el detalle de sus cargos y abonos con saldo, a hoy o a una fecha de
 * corte (derivado de los documentos y sus movimientos; nunca se guarda).
 */
export class ObtenerSaldosDelCliente {
  constructor(private readonly dependencias: DependenciasDeLeer) {}

  /** @throws CorteFuturo si la fecha de corte es posterior a hoy. */
  ejecutar(operador: Operador, pedido: { clienteId: string; corte?: string }): Promise<SaldosDelClienteDto> {
    const { unidadDeTrabajo, saldos, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      if (pedido.corte !== undefined && pedido.corte > hoy) throw new CorteFuturo();
      const documentos = await saldos.documentosDelCliente(pedido.clienteId, pedido.corte ?? null);
      const resumen = resumirSaldos(
        documentos.map(({ documento, saldoCentavos }) => ({ clase: documento.clase, saldoCentavos })),
      );
      return dtoDeSaldosDelCliente({ clienteId: pedido.clienteId, corte: pedido.corte ?? hoy, documentos, resumen });
    });
  }
}
