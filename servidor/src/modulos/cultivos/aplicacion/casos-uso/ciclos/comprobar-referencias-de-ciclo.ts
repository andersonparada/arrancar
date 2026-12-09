import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { CicloInvalido, PlantacionNoProductiva, VariedadDeOtroCultivo } from '../../../dominio/errores-de-ciclos.js';
import { exigirClaseAdmitida, type ClaseDeCiclo } from '../../../dominio/reglas-de-clase.js';
import type { CicloParaAsociar, ReferenciasDeSiembras } from '../../puertos/siembras.js';

/** Los registros que un ciclo nombra y la localidad donde está. */
export interface ReferenciasDelCiclo {
  /** El ciclo que se edita; en un ciclo nuevo no existe todavía. */
  cicloId?: string;
  localidadId: string;
  clase: ClaseDeCiclo;
  cultivoId: string;
  variedadId: string | null;
  destinoId: string | null;
  plantacionId: string | null;
  asociadoACicloId: string | null;
}

/** La variedad, el destino y el ciclo asociado de un ciclo ya creado (los únicos que se pueden cambiar). */
export async function comprobarLoCambiable(
  referencias: ReferenciasDeSiembras,
  ciclo: Pick<
    ReferenciasDelCiclo,
    'cicloId' | 'localidadId' | 'cultivoId' | 'variedadId' | 'destinoId' | 'asociadoACicloId'
  >,
): Promise<void> {
  if (ciclo.variedadId && !(await referencias.variedadEsDelCultivo(ciclo.variedadId, ciclo.cultivoId)))
    throw new VariedadDeOtroCultivo();
  if (ciclo.destinoId && !(await referencias.destinoExiste(ciclo.destinoId)))
    throw new RecursoNoEncontrado('El destino');
  await comprobarAsociado(referencias, ciclo);
}

type DelAsociado = Pick<ReferenciasDelCiclo, 'cicloId' | 'localidadId' | 'cultivoId' | 'asociadoACicloId'>;

async function comprobarAsociado(referencias: ReferenciasDeSiembras, ciclo: DelAsociado): Promise<void> {
  if (!ciclo.asociadoACicloId) return;
  if (ciclo.asociadoACicloId === ciclo.cicloId) throw new CicloInvalido('Un ciclo no puede ser asociado de sí mismo.');
  const principal = await referencias.ciclo(ciclo.asociadoACicloId);
  if (!principal) throw new RecursoNoEncontrado('El ciclo asociado');
  exigirPrincipalValido(principal, ciclo);
  if (ciclo.cicloId && (await referencias.tieneAsociados(ciclo.cicloId)))
    throw new CicloInvalido('El ciclo ya es principal de otros ciclos asociados: no puede ser asociado.');
}

function exigirPrincipalValido(principal: CicloParaAsociar, ciclo: DelAsociado): void {
  if (principal.localidadId !== ciclo.localidadId || !principal.abierto)
    throw new CicloInvalido('El ciclo asociado debe estar abierto y ser de la misma localidad.');
  if (principal.cultivoId === ciclo.cultivoId)
    throw new CicloInvalido('El ciclo asociado debe ser de un cultivo distinto al del principal.');
  if (principal.asociadoACicloId !== null)
    throw new CicloInvalido('El ciclo principal no puede ser a su vez asociado de otro.');
}

async function comprobarPlantacion(referencias: ReferenciasDeSiembras, ciclo: ReferenciasDelCiclo): Promise<void> {
  if (!ciclo.plantacionId) return;
  const plantacion = await referencias.plantacion(ciclo.plantacionId);
  if (!plantacion) throw new RecursoNoEncontrado('La plantación');
  if (plantacion.localidadId !== ciclo.localidadId || plantacion.cultivoId !== ciclo.cultivoId)
    throw new CicloInvalido('La plantación debe ser de la misma localidad y del mismo cultivo que el ciclo.');
  exigirEstadoDePlantacion(ciclo.clase, plantacion.estado);
}

function exigirEstadoDePlantacion(clase: ClaseDeCiclo, estado: string): void {
  if (clase === 'campana' && estado !== 'en_produccion') throw new PlantacionNoProductiva();
  if (clase === 'formacion' && estado !== 'en_formacion')
    throw new CicloInvalido('El ciclo de formación solo se abre en una plantación en formación.');
}

/**
 * Lo que se comprueba al crear un ciclo: el cultivo (activo y de una clase que admite ese ciclo), la localidad activa, la
 * variedad, el destino, la plantación y el ciclo asociado.
 * @throws RecursoNoEncontrado si algo que nombra no existe o el operador no lo ve.
 * @throws CicloInvalido, ClaseDeCicloNoAdmitida, VariedadDeOtroCultivo o PlantacionNoProductiva si no cumple las reglas.
 */
export async function comprobarReferenciasDelCiclo(
  referencias: ReferenciasDeSiembras,
  ciclo: ReferenciasDelCiclo,
): Promise<void> {
  const cultivo = await referencias.cultivo(ciclo.cultivoId);
  if (!cultivo.activo) throw new CicloInvalido('El cultivo está inactivo.');
  exigirClaseAdmitida(ciclo.clase, cultivo);
  if (!(await referencias.localidadActiva(ciclo.localidadId))) throw new CicloInvalido('La localidad está inactiva.');
  await comprobarLoCambiable(referencias, ciclo);
  await comprobarPlantacion(referencias, ciclo);
}
