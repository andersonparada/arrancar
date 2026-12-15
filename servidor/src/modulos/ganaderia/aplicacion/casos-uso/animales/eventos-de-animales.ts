import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Animal } from '../../../dominio/animal.js';
import type { FichaDeAnimalDto } from '../../dto/animal.dto.js';
import { AltaAnulada, AnimalReclasificado, AnimalesDadosDeAlta, PropiedadCambiada } from '../../../dominio/eventos.js';
import type { DependenciasDeAnimales } from './dependencias-de-animales.js';

type Publicador = Pick<DependenciasDeAnimales, 'publicadorDeEventos'>;

/** Anuncia el alta dentro de la unidad de trabajo: si se deshace, el evento tampoco queda. */
export function publicarAltaDeAnimal(
  { publicadorDeEventos }: Publicador,
  operador: Operador,
  {
    animal,
    pesoKg = null,
    partoId,
    compraId,
  }: { animal: Animal; pesoKg?: string | null; partoId?: string; compraId?: string },
): Promise<void> {
  const { id, especie, categoria, proposito, localidadId, fechaDeAlta, origen } = animal.instantanea();
  const evento = new AnimalesDadosDeAlta({
    empresaId: operador.empresaId,
    localidadId,
    fecha: fechaDeAlta,
    origen,
    ...(partoId === undefined ? {} : { partoId }),
    ...(compraId === undefined ? {} : { compraId }),
    animales: [
      { animalId: id.valor, especie, cabezas: 1, categoria, proposito, ...(pesoKg === null ? {} : { pesoKg }) },
    ],
  });
  return publicadorDeEventos.publicar([evento]);
}

/** Compensa el alta publicada con lo que la ficha decía (animal eliminado o alta corregida). */
export function publicarAltaAnulada(
  publicador: Publicador,
  operador: Operador,
  ficha: FichaDeAnimalDto,
): Promise<void> {
  return publicarAltaAnuladaDeParto(publicador, operador, { ficha });
}

/** Igual que `publicarAltaAnulada`; si el animal era de un parto o de una compra que se anula, el evento lleva su `partoId` o su `compraId`. */
export function publicarAltaAnuladaDeParto(
  { publicadorDeEventos }: Publicador,
  operador: Operador,
  { ficha, partoId, compraId }: { ficha: FichaDeAnimalDto; partoId?: string; compraId?: string },
): Promise<void> {
  const { id, especie, categoria, proposito, localidadId, fechaDeAlta, origen } = ficha;
  const evento = new AltaAnulada({
    empresaId: operador.empresaId,
    localidadId,
    fecha: fechaDeAlta,
    origen,
    ...(partoId === undefined ? {} : { partoId }),
    ...(compraId === undefined ? {} : { compraId }),
    animales: [{ animalId: id, especie, cabezas: 1, categoria, proposito }],
  });
  return publicadorDeEventos.publicar([evento]);
}

/** Lo que cambió de categoría o propósito, con cómo estaba y cómo quedó. */
export interface CambioDeCategoria {
  fecha: string;
  motivo: string;
  categoriaAnterior: string;
  propositoAnterior: string;
}

export function publicarReclasificacion(
  { publicadorDeEventos }: Publicador,
  operador: Operador,
  { animal, cambio }: { animal: Animal; cambio: CambioDeCategoria },
): Promise<void> {
  const { id, especie, categoria, proposito, localidadId } = animal.instantanea();
  const evento = new AnimalReclasificado({
    empresaId: operador.empresaId,
    localidadId,
    fecha: cambio.fecha,
    motivo: cambio.motivo,
    animales: [
      {
        animalId: id.valor,
        especie,
        cabezas: 1,
        categoriaAnterior: cambio.categoriaAnterior,
        propositoAnterior: cambio.propositoAnterior,
        categoriaNueva: categoria,
        propositoNuevo: proposito,
      },
    ],
  });
  return publicadorDeEventos.publicar([evento]);
}

export interface CambioDePropiedadPublicado {
  fecha: string;
  propiedadAnterior: string;
  porcentajePropio: string | null;
}

export function publicarCambioDePropiedad(
  { publicadorDeEventos }: Publicador,
  operador: Operador,
  { animal, cambio }: { animal: Animal; cambio: CambioDePropiedadPublicado },
): Promise<void> {
  const { id, especie, propiedad, localidadId } = animal.instantanea();
  const evento = new PropiedadCambiada({
    empresaId: operador.empresaId,
    localidadId,
    fecha: cambio.fecha,
    animalId: id.valor,
    especie,
    cabezas: 1,
    propiedadAnterior: cambio.propiedadAnterior,
    propiedadNueva: propiedad,
    ...(cambio.porcentajePropio === null ? {} : { porcentajePropio: cambio.porcentajePropio }),
  });
  return publicadorDeEventos.publicar([evento]);
}
