import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ContratoConCuotasDocumentadas, ContratoConCuotasVencidas } from '../../../dominio/errores-de-cuota.js';
import type { ContratoDto } from '../../dto/contrato.dto.js';
import type { CuotaDeRentaDto } from '../../dto/cuota.dto.js';
import type { DependenciasDeContratos } from './dependencias-de-contratos.js';

/** El contrato como lo ve la pantalla, con sus parcelas y las cuotas de su calendario: lo que guarda la auditoría. */
export type ContratoConCuotas = ContratoDto & { cuotas: CuotaDeRentaDto[] };

export async function contratoParaAuditar(
  dependencias: Pick<DependenciasDeContratos, 'consultasDeContratos' | 'consultasDeCuotas'>,
  contratoId: string,
): Promise<ContratoConCuotas> {
  const contrato = await dependencias.consultasDeContratos.obtener(contratoId);
  return { ...contrato, cuotas: await dependencias.consultasDeCuotas.delContrato(contratoId) };
}

/**
 * Un contrato con cuotas documentadas ya tiene historia: no se anula ni se elimina (con una vencida sin documentar,
 * tampoco se elimina: se anula).
 * @throws ContratoConCuotasDocumentadas si alguna cuota está documentada.
 * @throws ContratoConCuotasVencidas al eliminar, si hay cuotas pendientes vencidas.
 */
export async function exigirSinCuotasConHistoria(
  dependencias: Pick<DependenciasDeContratos, 'consultasDeCuotas' | 'reloj'>,
  operador: Operador,
  consulta: { contratoId: string; accion: 'anular' | 'eliminar' },
): Promise<void> {
  const { documentadas, vencidas } = await dependencias.consultasDeCuotas.conteoDelContrato(
    consulta.contratoId,
    await dependencias.reloj.hoy(operador),
  );
  if (documentadas > 0) throw new ContratoConCuotasDocumentadas(consulta.accion);
  if (consulta.accion === 'eliminar' && vencidas > 0) throw new ContratoConCuotasVencidas();
}
