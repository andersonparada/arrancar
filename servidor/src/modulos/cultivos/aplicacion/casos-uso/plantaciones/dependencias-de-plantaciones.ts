import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { PlantacionInvalida, VariedadDeOtroCultivo } from '../../../dominio/errores-de-ciclos.js';
import type { Plantacion } from '../../../dominio/plantacion.js';
import type { ConversorDeSuperficies } from '../../conversor-de-superficies.js';
import type { ConsultasPlantaciones, RepositorioPlantaciones } from '../../puertos/repositorio-plantaciones.js';
import type { ReferenciasDeSiembras } from '../../puertos/siembras.js';

/** Lo que usan los casos de uso de las plantaciones. */
export interface DependenciasDePlantaciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  repositorio: RepositorioPlantaciones;
  consultas: ConsultasPlantaciones;
  referencias: ReferenciasDeSiembras;
  conversor: ConversorDeSuperficies;
}

/**
 * La plantación, con su fila bloqueada hasta el fin de la transacción.
 * @throws RecursoNoEncontrado si no existe o el operador no la ve (empresa o localidad ajena).
 */
export async function plantacionExistente(repositorio: RepositorioPlantaciones, id: string): Promise<Plantacion> {
  const plantacion = await repositorio.buscarBloqueando(Identificador.desde(id));
  if (!plantacion) throw new RecursoNoEncontrado('La plantación');
  return plantacion;
}

/**
 * La variedad (si la hay) debe ser del cultivo.
 * @throws VariedadDeOtroCultivo si es de otro.
 */
export async function exigirVariedadDelCultivo(
  referencias: ReferenciasDeSiembras,
  { variedadId, cultivoId }: { variedadId: string | null; cultivoId: string },
): Promise<void> {
  if (variedadId && !(await referencias.variedadEsDelCultivo(variedadId, cultivoId))) throw new VariedadDeOtroCultivo();
}

/**
 * El cultivo de una plantación: activo y de los que se tratan como plantación (los de vida corta van como ciclo productivo).
 * @throws RecursoNoEncontrado si no existe.
 * @throws PlantacionInvalida si es anual, de ciclo productivo o está inactivo.
 */
export async function exigirCultivoDePlantacion(referencias: ReferenciasDeSiembras, cultivoId: string): Promise<void> {
  const cultivo = await referencias.cultivo(cultivoId);
  if (!cultivo.activo) throw new PlantacionInvalida('El cultivo está inactivo.');
  if (cultivo.clase === 'anual' || cultivo.tratamientoDeSiembra !== 'plantacion')
    throw new PlantacionInvalida('El cultivo no se lleva como plantación: úselo en un ciclo anual o productivo.');
}
