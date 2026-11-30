import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { CuotaDeRenta } from '../../../dominio/cuota-de-renta.js';
import type { DependenciasDeContratos } from '../contratos/dependencias-de-contratos.js';
import { publicarCuotaMarcada } from '../contratos/eventos-de-contratos.js';

/** Las cuotas se trabajan con lo mismo que los contratos: su repositorio, sus consultas, el reloj y la auditoría. */
export type DependenciasDeCuotas = DependenciasDeContratos;

/** El recurso de la auditoría de las cuotas de renta. */
export const RECURSO_DE_CUOTAS = 'parcelas.cuotas-de-renta';

/**
 * La cuota, con su fila bloqueada hasta el final de la transacción.
 * @throws RecursoNoEncontrado si no existe o el operador no la ve (empresa o localidad ajena).
 */
export async function cuotaExistente(
  cuotas: Pick<DependenciasDeCuotas['cuotas'], 'buscarBloqueando'>,
  id: string,
): Promise<CuotaDeRenta> {
  const cuota = await cuotas.buscarBloqueando(Identificador.desde(id));
  if (!cuota) throw new RecursoNoEncontrado('La cuota');
  return cuota;
}

/** Anuncia el cambio de estado de la cuota, con la localidad de su contrato. */
export async function anunciarCuota(
  dependencias: DependenciasDeCuotas,
  { operador, cuota }: { operador: Operador; cuota: CuotaDeRenta },
): Promise<void> {
  const { localidadId } = await dependencias.consultasDeContratos.obtener(cuota.instantanea().contratoId.valor);
  await publicarCuotaMarcada(
    dependencias,
    { cuota, contrato: { empresaId: operador.empresaId, localidadId } },
    await dependencias.reloj.hoy(operador),
  );
}
