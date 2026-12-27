import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { UmbralesDeCategoria } from '../../../dominio/categoria-propuesta.js';
import type { DescripcionDelAnimal } from '../../../dominio/datos-del-animal.js';
import type { Especie } from '../../../dominio/especies.js';
import { exigirPadresDeLaCria } from '../../../dominio/cruces.js';
import { parametroDeEspecie } from '../../../dominio/parametros-de-especie.js';
import { AnimalInvalido, exigirMadreHembra, exigirPadreMacho } from '../../../dominio/reglas-del-animal.js';
import type { DependenciasDeAnimales } from './dependencias-de-animales.js';

type ParaReferencias = Pick<DependenciasDeAnimales, 'repositorio' | 'razas'>;

/**
 * Lee por su repositorio la raza, la madre y el padre que llegaron del cliente (si no aparecen, `RecursoNoEncontrado`,
 * existan o no en otra finca o cuenta) y revisa que la raza sea de la especie que la madre sea hembra y el padre macho
 * y que puedan dar un animal de esa especie.
 * @throws RecursoNoEncontrado si algo no existe o el operador no lo ve.
 */
export async function exigirReferenciasDelAnimal(
  { repositorio, razas }: ParaReferencias,
  descripcion: Pick<DescripcionDelAnimal, 'razaId' | 'madreId' | 'padreId'>,
  especie: Especie,
): Promise<void> {
  if (descripcion.razaId !== null && (await razas.obtener(descripcion.razaId)).especie !== especie)
    throw new AnimalInvalido('La raza elegida no es de la especie del animal.');
  const madre = await especieDeLaMadre(repositorio, descripcion.madreId);
  const padre = await especieDelPadre(repositorio, descripcion.padreId);
  exigirPadresDeLaCria(especie, { madre, padre });
}

async function especieDeLaMadre(repositorio: ParaReferencias['repositorio'], madreId: string | null) {
  if (madreId === null) return null;
  const madre = await repositorio.buscar(Identificador.desde(madreId));
  if (!madre) throw new RecursoNoEncontrado('La madre');
  exigirMadreHembra(madre.instantanea().sexo);
  return madre.instantanea().especie;
}

async function especieDelPadre(repositorio: ParaReferencias['repositorio'], padreId: string | null) {
  if (padreId === null) return null;
  const padre = await repositorio.buscar(Identificador.desde(padreId));
  if (!padre) throw new RecursoNoEncontrado('El padre');
  exigirPadreMacho(padre.instantanea().sexo);
  return padre.instantanea().especie;
}

/** Los umbrales de la especie: lo configurado por la empresa o la instalación y, si no, lo del catálogo. */
export async function umbralesDeLaEspecie(
  configuracion: DependenciasDeAnimales['configuracion'],
  operador: Operador,
  especie: Especie,
): Promise<UmbralesDeCategoria> {
  const dias = await configuracion.parametro(operador, 'diasDeDestete');
  const hembra = await configuracion.parametro(operador, 'mesesHembraDeReemplazo');
  const macho = await configuracion.parametro(operador, 'mesesMachoReproductor');
  const adulto = await configuracion.parametro(operador, 'mesesDeAdulto');
  return {
    diasDeDestete: parametroDeEspecie('diasDeDestete', especie, dias),
    mesesHembraDeReemplazo: parametroDeEspecie('mesesHembraDeReemplazo', especie, hembra),
    mesesMachoReproductor: parametroDeEspecie('mesesMachoReproductor', especie, macho),
    mesesDeAdulto: parametroDeEspecie('mesesDeAdulto', especie, adulto),
  };
}
