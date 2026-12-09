import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { esCategoriaDeSexo } from './categorias.js';
import type { DatosDeControlDelAnimal, DescripcionDelAnimal, Sexo } from './datos-del-animal.js';
import type { Especie } from './especies.js';

/** Un dato del animal no cumple sus reglas. */
export class AnimalInvalido extends DatoInvalido {
  readonly codigo = 'animal_invalido';
}

/** La categoría no existe para la especie o no corresponde al sexo del animal. */
export class CategoriaNoCorresponde extends DatoInvalido {
  readonly codigo = 'categoria_no_corresponde';
}

export class MadreNoEsHembra extends DatoInvalido {
  readonly codigo = 'madre_no_es_hembra';
}

export class PadreNoEsMacho extends DatoInvalido {
  readonly codigo = 'padre_no_es_macho';
}

/** @throws AnimalInvalido si los datos que fijan la categoría y la edad no cuadran entre sí. */
export function datosDeControlValidos(datos: DatosDeControlDelAnimal): DatosDeControlDelAnimal {
  if (datos.castrado && datos.sexo !== 'macho') throw new AnimalInvalido('Solo un macho puede estar castrado.');
  if (datos.nacimientoEstimado && datos.fechaDeNacimiento === null)
    throw new AnimalInvalido('Para decir que el nacimiento es estimado escriba la fecha de nacimiento.');
  if (datos.fechaDeNacimiento !== null && datos.fechaDeAlta < datos.fechaDeNacimiento)
    throw new AnimalInvalido('La fecha de alta no puede ser anterior a la de nacimiento.');
  return datos;
}

/** @throws AnimalInvalido si el alta es de origen «otra» y no dice de dónde viene el animal. */
export function exigirDetalleDeOrigen(origen: string, detalleDeOrigen: string | null): void {
  if (origen === 'otra' && detalleDeOrigen === null)
    throw new AnimalInvalido('Para una alta de origen «otra» escriba de dónde viene el animal.');
}

/** @throws AnimalInvalido si los datos de los padres se contradicen o apuntan al mismo animal. */
export function descripcionValida(descripcion: DescripcionDelAnimal, id: string): DescripcionDelAnimal {
  if (descripcion.madreId === id || descripcion.padreId === id)
    throw new AnimalInvalido('Un animal no puede ser su propia madre o su propio padre.');
  if (descripcion.padreId !== null && descripcion.padreExterno !== null)
    throw new AnimalInvalido('Escriba el padre como animal del hato o como texto, no las dos cosas.');
  return descripcion;
}

/** @throws CategoriaNoCorresponde si la categoría no es de la especie y el sexo. */
export function exigirCategoriaDe(especie: Especie, sexo: Sexo, categoria: string): void {
  if (!esCategoriaDeSexo(especie, sexo, categoria))
    throw new CategoriaNoCorresponde(`La categoría «${categoria}» no corresponde a este animal.`);
}

/** @throws MadreNoEsHembra si el animal elegido como madre es macho. */
export function exigirMadreHembra(sexo: Sexo): void {
  if (sexo !== 'hembra') throw new MadreNoEsHembra('La madre debe ser una hembra.');
}

/** @throws PadreNoEsMacho si el animal elegido como padre es hembra. */
export function exigirPadreMacho(sexo: Sexo): void {
  if (sexo !== 'macho') throw new PadreNoEsMacho('El padre debe ser un macho.');
}
