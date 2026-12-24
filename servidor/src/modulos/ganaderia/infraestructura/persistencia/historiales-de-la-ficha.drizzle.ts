import { asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type { FichaDeAnimalDto } from '../../aplicacion/dto/animal.dto.js';
import { fierros } from './fierros.tablas.js';
import { categoriasDeAnimales, propiedadesDeAnimales, ubicaciones } from './historiales-de-animales.tablas.js';
import { cambiosDeIdentificacion, fierrosDeAnimales } from './identificacion-de-animales.tablas.js';

type Historiales = Pick<
  FichaDeAnimalDto,
  'categorias' | 'ubicaciones' | 'propiedades' | 'fierros' | 'cambiosDeIdentificacion'
>;

function categoriasDe(animalId: string) {
  return transaccionEnCurso()
    .select({
      id: categoriasDeAnimales.id,
      desde: categoriasDeAnimales.desde,
      hasta: categoriasDeAnimales.hasta,
      categoria: categoriasDeAnimales.categoria,
      proposito: categoriasDeAnimales.proposito,
      motivo: categoriasDeAnimales.motivo,
    })
    .from(categoriasDeAnimales)
    .where(eq(categoriasDeAnimales.animalId, animalId))
    .orderBy(asc(categoriasDeAnimales.desde));
}

function ubicacionesDe(animalId: string) {
  return transaccionEnCurso()
    .select({
      id: ubicaciones.id,
      desde: ubicaciones.desde,
      hasta: ubicaciones.hasta,
      localidadId: ubicaciones.localidadId,
      localidadNombre: localidades.nombre,
      parcelaId: ubicaciones.parcelaId,
      parcelaNombre: parcelas.nombre,
      trasladoId: ubicaciones.trasladoId,
    })
    .from(ubicaciones)
    .innerJoin(localidades, eq(localidades.id, ubicaciones.localidadId))
    .leftJoin(parcelas, eq(parcelas.id, ubicaciones.parcelaId))
    .where(eq(ubicaciones.animalId, animalId))
    .orderBy(asc(ubicaciones.desde));
}

function propiedadesDe(animalId: string) {
  return transaccionEnCurso()
    .select({
      id: propiedadesDeAnimales.id,
      desde: propiedadesDeAnimales.desde,
      hasta: propiedadesDeAnimales.hasta,
      propiedad: propiedadesDeAnimales.propiedad,
      propietarioId: propiedadesDeAnimales.propietarioId,
      propietario: propiedadesDeAnimales.propietario,
      porcentajePropio: propiedadesDeAnimales.porcentajePropio,
      motivo: propiedadesDeAnimales.motivo,
    })
    .from(propiedadesDeAnimales)
    .where(eq(propiedadesDeAnimales.animalId, animalId))
    .orderBy(asc(propiedadesDeAnimales.desde));
}

function fierrosDe(animalId: string) {
  return transaccionEnCurso()
    .select({
      id: fierrosDeAnimales.id,
      fecha: fierrosDeAnimales.fecha,
      fierroId: fierrosDeAnimales.fierroId,
      fierroNombre: fierros.nombre,
      fierroAjeno: fierrosDeAnimales.fierroAjeno,
    })
    .from(fierrosDeAnimales)
    .leftJoin(fierros, eq(fierros.id, fierrosDeAnimales.fierroId))
    .where(eq(fierrosDeAnimales.animalId, animalId))
    .orderBy(asc(fierrosDeAnimales.fecha));
}

function cambiosDe(animalId: string) {
  return transaccionEnCurso()
    .select({
      id: cambiosDeIdentificacion.id,
      fecha: cambiosDeIdentificacion.fecha,
      campo: cambiosDeIdentificacion.campo,
      anterior: cambiosDeIdentificacion.anterior,
      nuevo: cambiosDeIdentificacion.nuevo,
      motivo: cambiosDeIdentificacion.motivo,
    })
    .from(cambiosDeIdentificacion)
    .where(eq(cambiosDeIdentificacion.animalId, animalId))
    .orderBy(asc(cambiosDeIdentificacion.fecha), asc(cambiosDeIdentificacion.creadoEn));
}

/** Los historiales de la ficha del animal, cada uno del más antiguo al más reciente. */
export async function historialesDeLaFicha(animalId: string): Promise<Historiales> {
  const categorias = await categoriasDe(animalId);
  const lugares = await ubicacionesDe(animalId);
  const propiedades = await propiedadesDe(animalId);
  const losFierros = await fierrosDe(animalId);
  const cambios = await cambiosDe(animalId);
  return {
    categorias,
    ubicaciones: lugares,
    propiedades,
    fierros: losFierros,
    cambiosDeIdentificacion: cambios,
  };
}
