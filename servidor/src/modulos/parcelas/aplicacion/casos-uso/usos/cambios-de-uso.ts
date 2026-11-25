import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { UsoCambiado } from '../../../dominio/eventos.js';
import type { Parcela } from '../../../dominio/parcela.js';
import type { UsoDto } from '../../dto/uso.dto.js';
import type { DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';

/** Qué dejó de regir, qué rige ahora y desde cuándo. */
export interface CambioDeUso {
  usoAnterior: string | null;
  usoNuevo: string | null;
  desde: string;
}

/** Anuncia el cambio de uso dentro de la unidad de trabajo: si la operación se deshace, el evento tampoco queda. */
export function publicarCambioDeUso(
  dependencias: Pick<DependenciasDeParcelas, 'publicadorDeEventos'>,
  operador: Operador,
  { parcela, cambio }: { parcela: Parcela; cambio: CambioDeUso },
): Promise<void> {
  const evento = new UsoCambiado({
    empresaId: operador.empresaId,
    localidadId: parcela.instantanea().localidadId,
    parcelaId: parcela.id.valor,
    fecha: cambio.desde,
    ...cambio,
  });
  return dependencias.publicadorDeEventos.publicar([evento]);
}

/**
 * Fija el último día de un período. Con `preguntar`, antes avisa a los módulos de rubro (Cultivos puede rechazar el
 * cierre); al inactivar la parcela ya preguntaron, así que no se repite.
 * @throws RecursoNoEncontrado si el período ya no existe.
 */
export async function cerrarElPeriodo(
  dependencias: Pick<DependenciasDeParcelas, 'usos' | 'avisos'>,
  operador: Operador,
  { uso, hasta, preguntar }: { uso: UsoDto; hasta: string; preguntar: boolean },
): Promise<void> {
  if (preguntar) {
    await dependencias.avisos.porCerrarUso(operador, {
      parcelaId: uso.parcelaId,
      usoId: uso.id,
      uso: uso.uso,
      hasta,
    });
  }
  const entidad = await dependencias.usos.buscar(Identificador.desde(uso.id));
  if (!entidad) throw new RecursoNoEncontrado('El período de uso');
  entidad.cerrar(hasta);
  await dependencias.usos.guardar(entidad);
}

/**
 * Al inactivar una parcela, cierra su uso vigente en la fecha de la baja (o el mismo día en que empezó, si la baja es
 * anterior) y anuncia el cambio. Sin uso vigente no hace nada.
 */
export async function cerrarElUsoVigente(
  dependencias: DependenciasDeParcelas,
  operador: Operador,
  { parcela, fecha }: { parcela: Parcela; fecha: string },
): Promise<void> {
  const vigente = (await dependencias.consultasDeUsos.listar(parcela.id.valor)).find((uso) => uso.hasta === null);
  if (!vigente) return;
  const hasta = fecha < vigente.desde ? vigente.desde : fecha;
  await cerrarElPeriodo(dependencias, operador, { uso: vigente, hasta, preguntar: false });
  const cambio = { usoAnterior: vigente.uso, usoNuevo: null, desde: sumarDias(hasta, 1) };
  await publicarCambioDeUso(dependencias, operador, { parcela, cambio });
}
