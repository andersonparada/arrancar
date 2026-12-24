import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { DevolucionConCargoMovido } from '../../../dominio/errores-de-saldos.js';
import { datosDeDocumentoDto } from '../../dto/documento-por-cobrar.dto.js';
import type { DependenciasDeDevolver } from './dependencias-de-devoluciones.js';

/**
 * Lo devuelto que se está cobrando por un cheque rechazado, con las filas bloqueadas: se leen ya con los recibos en
 * mano, para ver el que acabe de crear un rechazo. @throws DevolucionConCargoMovido si alguno ya tiene movimientos.
 */
export async function cargosSinMovimientos(
  { devoluciones, documentos, movimientos }: DependenciasDeDevolver,
  devolucionId: string,
): Promise<DocumentoPorCobrar[]> {
  const cargos = await documentos.buscarVarios(await devoluciones.cargosNacidos(devolucionId));
  const movidos: string[] = [];
  for (const cargo of cargos) {
    if (await movimientos.tieneMovimientosVigentes(cargo)) {
      movidos.push(...(await movimientos.movimientosDelCargo(cargo.id)));
    }
  }
  if (movidos.length > 0) throw new DevolucionConCargoMovido([...new Set(movidos)]);
  return cargos;
}

/** El dinero en realidad no salió: lo que se le cobraba deja de deberse, cada cargo con su auditoría. */
export async function anularCargos(
  { documentos, auditoria }: DependenciasDeDevolver,
  operador: Operador,
  { cargos, motivo }: { cargos: readonly DocumentoPorCobrar[]; motivo: string },
): Promise<Array<{ cargoId: string; montoCentavos: number }>> {
  for (const cargo of cargos) {
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.documentos',
      registroId: cargo.id,
      accion: 'anular',
      anterior: datosDeDocumentoDto(cargo),
      motivo,
    });
    await documentos.anular(cargo.id, { anuladoPor: operador.usuarioId, motivo });
  }
  return cargos.map(({ id, totalCentavos }) => ({ cargoId: id, montoCentavos: totalCentavos }));
}
