import { and, count, eq, gt, isNotNull, isNull, ne, or } from 'drizzle-orm';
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
import { AnimalConHistoria } from '../../dominio/errores-de-animales.js';
import { animales } from './animales.tablas.js';
import { tieneEventosDeReproduccion } from './eventos-de-reproduccion-del-animal.drizzle.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { animalesContados } from './conteos.tablas.js';
import { controlesLecheros } from './controles-lecheros.tablas.js';
import { lotes } from './lotes.tablas.js';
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
    await tx.update(animalesEnLotes).set({ desde: fechaDeAlta }).where(eq(animalesEnLotes.animalId, animalId));
    await this.exigirAltaDentroDelLote(animalId);
  }

  /** La pertenencia no puede quedar antes del inicio de su lote. */
  private async exigirAltaDentroDelLote(animalId: string): Promise<void> {
    const [fila] = await transaccionEnCurso()
      .select({ n: count() })
      .from(animalesEnLotes)
      .innerJoin(lotes, and(eq(lotes.id, animalesEnLotes.loteId), eq(lotes.empresaId, animalesEnLotes.empresaId)))
      .where(and(eq(animalesEnLotes.animalId, animalId), gt(lotes.fechaDeInicio, animalesEnLotes.desde)));
    if ((fila?.n ?? 0) > 0)
      throw new AnimalConHistoria('La fecha de alta no puede ser anterior al inicio del lote donde está el animal.');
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
    const total = async (
      tabla:
        | typeof cambiosDeIdentificacion
        | typeof categoriasDeAnimales
        | typeof ubicaciones
        | typeof propiedadesDeAnimales,
    ) => (await tx.select({ n: count() }).from(tabla).where(eq(tabla.animalId, animalId)))[0]?.n ?? 0;
    if ((await total(cambiosDeIdentificacion)) > 0) return true;
    if (await this.tieneAplicaciones(animalId)) return true;
    if (await this.tieneControlesLecheros(animalId)) return true;
    if (await this.tieneConteos(animalId)) return true;
    for (const tabla of [categoriasDeAnimales, ubicaciones, propiedadesDeAnimales]) {
      if ((await total(tabla)) > 1) return true;
    }
    if (await tieneEventosDeReproduccion(animalId)) return true;
    return (await this.pertenenciasPosterioresAlAlta(animalId)) > 0;
  }

  /** Una aplicación sanitaria (vigente o anulada) es historia: el animal ya no se elimina ni cambia su fecha de alta. */
  private async tieneAplicaciones(animalId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ n: count() })
      .from(aplicaciones)
      .where(eq(aplicaciones.animalId, animalId));
    return (fila?.n ?? 0) > 0;
  }

  /** Haber sido visto en un conteo por arete es historia: el animal ya no se elimina ni cambia su fecha de alta. */
  private async tieneConteos(animalId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ n: count() })
      .from(animalesContados)
      .where(eq(animalesContados.animalId, animalId));
    return (fila?.n ?? 0) > 0;
  }

  /** Un control lechero es historia: el animal ya no se elimina ni cambia su fecha de alta. */
  private async tieneControlesLecheros(animalId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ n: count() })
      .from(controlesLecheros)
      .where(eq(controlesLecheros.hembraId, animalId));
    return (fila?.n ?? 0) > 0;
  }

  /** La pertenencia vigente que nace con el alta (misma fecha) no es historia posterior; una cerrada sí. */
  private async pertenenciasPosterioresAlAlta(animalId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ n: count() })
      .from(animalesEnLotes)
      .innerJoin(animales, eq(animales.id, animalesEnLotes.animalId))
      .where(
        and(
          eq(animalesEnLotes.animalId, animalId),
          or(ne(animalesEnLotes.desde, animales.fechaDeAlta), isNotNull(animalesEnLotes.hasta)),
        ),
      );
    return fila?.n ?? 0;
  }
}
