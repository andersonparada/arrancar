import type { Animal } from '../../../dominio/animal.js';
import { fierroDelAnimalValido, type DatosDeFierroDelAnimal } from '../../../dominio/fierro-del-animal.js';
import type { DatosDePropiedad } from '../../../dominio/propiedad.js';
import type { DependenciasDeAnimales } from './dependencias-de-animales.js';

interface DeLaAlta {
  animal: Animal;
  propiedad: DatosDePropiedad;
  fierro: DatosDeFierroDelAnimal;
}

/**
 * Abre la historia del animal el día de su alta: su categoría (motivo `alta`), su ubicación, su propiedad y, si trae
 * uno, su fierro. Las copias de `animales` ya vienen con lo mismo desde el alta.
 */
export async function abrirHistoriaDeAlta(
  { historiales }: Pick<DependenciasDeAnimales, 'historiales'>,
  { animal, propiedad, fierro }: DeLaAlta,
): Promise<void> {
  const { id, fechaDeAlta: desde, categoria, proposito, localidadId, parcelaId } = animal.instantanea();
  await historiales.abrirCategoria(id.valor, { desde, categoria, proposito, motivo: 'alta' });
  await historiales.abrirUbicacion(id.valor, { desde, localidadId, parcelaId });
  await historiales.abrirPropiedad(id.valor, { ...propiedad, desde, motivo: 'alta' });
  const { fierroId, fierroAjeno } = fierroDelAnimalValido(fierro, false);
  if (fierroId !== null || fierroAjeno !== null)
    await historiales.agregarFierro(id.valor, { fecha: desde, fierroId, fierroAjeno });
}
