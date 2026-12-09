import { and, count, eq, isNull } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CategoriaDelAnimalDto, PropiedadDelAnimalDto } from '../../aplicacion/dto/historiales-del-animal.dto.js';
import type {
  HistorialesDelAnimal,
  NuevaCategoria,
  NuevaPropiedad,
  NuevaUbicacion,
  NuevoCambioDeIdentificacion,
  NuevoFierroDelAnimal,
} from '../../aplicacion/puertos/historiales-del-animal.js';
import { cambiosDeIdentificacion, fierrosDeAnimales } from './identificacion-de-animales.tablas.js';
import { animalesEnLotes } from './pertenencias-a-lotes.tablas.js';
import { categoriasDeAnimales, propiedadesDeAnimales, ubicaciones } from './historiales-de-animales.tablas.js';

const empresa = () => deLaTransaccion.empresa();

/** Escribe y lee los historiales de un animal; la seguridad por empresa y por finca (RLS) limita lo que se ve. */
export class HistorialesDelAnimalDrizzle implements HistorialesDelAnimal {
  async categoriaVigente(animalId: string): Promise<CategoriaDelAnimalDto | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(categoriasDeAnimales)
      .where(and(eq(categoriasDeAnimales.animalId, animalId), isNull(categoriasDeAnimales.hasta)));
    if (!fila) return null;
    const { id, desde, hasta, categoria, proposito, motivo } = fila;
    return { id, desde, hasta, categoria, proposito, motivo };
  }

  async abrirCategoria(animalId: string, datos: NuevaCategoria): Promise<void> {
    const { desde, categoria, proposito, motivo } = datos;
    await transaccionEnCurso()
      .insert(categoriasDeAnimales)
      .values({ empresaId: empresa(), animalId, desde, categoria, proposito, motivo });
  }

  async cerrarCategoriaVigente(animalId: string, hasta: string): Promise<void> {
    await transaccionEnCurso()
      .update(categoriasDeAnimales)
      .set({ hasta })
      .where(and(eq(categoriasDeAnimales.animalId, animalId), isNull(categoriasDeAnimales.hasta)));
  }

  async corregirCategoriaVigente(animalId: string, categoria: string): Promise<void> {
    await transaccionEnCurso()
      .update(categoriasDeAnimales)
      .set({ categoria })
      .where(and(eq(categoriasDeAnimales.animalId, animalId), isNull(categoriasDeAnimales.hasta)));
  }

  async alinearAlta(animalId: string, fechaDeAlta: string): Promise<void> {
    const tx = transaccionEnCurso();
    await tx
      .update(categoriasDeAnimales)
      .set({ desde: fechaDeAlta })
      .where(eq(categoriasDeAnimales.animalId, animalId));
    await tx.update(ubicaciones).set({ desde: fechaDeAlta }).where(eq(ubicaciones.animalId, animalId));
    await tx
      .update(propiedadesDeAnimales)
      .set({ desde: fechaDeAlta })
      .where(eq(propiedadesDeAnimales.animalId, animalId));
  }

  async abrirUbicacion(animalId: string, datos: NuevaUbicacion): Promise<void> {
    const { desde, localidadId, parcelaId } = datos;
    await transaccionEnCurso()
      .insert(ubicaciones)
      .values({ empresaId: empresa(), animalId, desde, localidadId, parcelaId });
  }

  async propiedadVigente(animalId: string): Promise<PropiedadDelAnimalDto | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(propiedadesDeAnimales)
      .where(and(eq(propiedadesDeAnimales.animalId, animalId), isNull(propiedadesDeAnimales.hasta)));
    if (!fila) return null;
    const { empresaId, animalId: _animal, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...propiedad } = fila;
    return propiedad;
  }

  async abrirPropiedad(animalId: string, datos: NuevaPropiedad): Promise<void> {
    const { desde, propiedad, propietarioId, propietario, porcentajePropio, motivo } = datos;
    await transaccionEnCurso().insert(propiedadesDeAnimales).values({
      empresaId: empresa(),
      animalId,
      desde,
      propiedad,
      propietarioId,
      propietario,
      porcentajePropio,
      motivo,
    });
  }

  async cerrarPropiedadVigente(animalId: string, hasta: string): Promise<void> {
    await transaccionEnCurso()
      .update(propiedadesDeAnimales)
      .set({ hasta })
      .where(and(eq(propiedadesDeAnimales.animalId, animalId), isNull(propiedadesDeAnimales.hasta)));
  }

  async agregarFierro(animalId: string, datos: NuevoFierroDelAnimal): Promise<void> {
    const { fecha, fierroId, fierroAjeno } = datos;
    await transaccionEnCurso()
      .insert(fierrosDeAnimales)
      .values({ empresaId: empresa(), animalId, fecha, fierroId, fierroAjeno });
  }

  async agregarCambioDeIdentificacion(animalId: string, datos: NuevoCambioDeIdentificacion): Promise<void> {
    const { fecha, campo, anterior, nuevo, motivo } = datos;
    await transaccionEnCurso()
      .insert(cambiosDeIdentificacion)
      .values({ empresaId: empresa(), animalId, fecha, campo, anterior, nuevo, motivo });
  }

  async tieneHistoriaPosteriorAlAlta(animalId: string): Promise<boolean> {
    const tx = transaccionEnCurso();
    const [cambios, categorias, lugares, propiedades, lotes] = await Promise.all([
      tx.select({ n: count() }).from(cambiosDeIdentificacion).where(eq(cambiosDeIdentificacion.animalId, animalId)),
      tx.select({ n: count() }).from(categoriasDeAnimales).where(eq(categoriasDeAnimales.animalId, animalId)),
      tx.select({ n: count() }).from(ubicaciones).where(eq(ubicaciones.animalId, animalId)),
      tx.select({ n: count() }).from(propiedadesDeAnimales).where(eq(propiedadesDeAnimales.animalId, animalId)),
      tx.select({ n: count() }).from(animalesEnLotes).where(eq(animalesEnLotes.animalId, animalId)),
    ]);
    return (
      (cambios[0]?.n ?? 0) > 0 ||
      (lotes[0]?.n ?? 0) > 0 ||
      [categorias, lugares, propiedades].some((filas) => (filas[0]?.n ?? 0) > 1)
    );
  }
}
