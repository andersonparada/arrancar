import { and, desc, eq, gte, isNull, lte, max } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  DatosDeAnulacion,
  Impresion,
  ImpresionNueva,
  RepositorioDeImpresiones,
} from '../../aplicacion/puertos/puertos-de-impresion.js';
import type { FirmantesDto } from '../../aplicacion/dto/estados.dto.js';
import type { Libro } from '../../dominio/impresion/libros.js';
import type { ClaveDePeriodo } from '../../dominio/periodo.js';
import { impresiones } from './impresiones.tablas.js';

type Fila = typeof impresiones.$inferSelect;

const aImpresion = (fila: Fila): Impresion => ({
  id: fila.id,
  libro: fila.libro,
  ejercicio: fila.ejercicio,
  desdeMes: fila.desdeMes,
  hastaMes: fila.hastaMes,
  modo: fila.modo,
  folioDesde: fila.folioDesde,
  folioHasta: fila.folioHasta,
  paginas: fila.paginas,
  archivoId: fila.archivoId,
  anexoArchivoId: fila.anexoArchivoId,
  constanciaArchivoId: fila.constanciaArchivoId,
  versionDePlantilla: fila.versionDePlantilla,
  resolucionDeHabilitacion: fila.resolucionDeHabilitacion,
  firmantes: fila.firmantes as FirmantesDto | null,
  anuladaEn: fila.anuladaEn,
  anuladaPor: fila.anuladaPor,
  motivo: fila.motivo,
  creadoEn: fila.creadoEn,
  creadoPor: fila.creadoPor,
});

/** La tabla tiene seguridad por empresa (RLS): solo se ven y se escriben las impresiones de la empresa activa. */
export class RepositorioDeImpresionesDrizzle implements RepositorioDeImpresiones {
  async agregar(empresaId: string, impresion: ImpresionNueva): Promise<Impresion> {
    const [fila] = await transaccionEnCurso()
      .insert(impresiones)
      .values({ ...impresion, empresaId })
      .returning();
    return aImpresion(fila!);
  }

  async buscar(id: string): Promise<Impresion | null> {
    const [fila] = await transaccionEnCurso().select().from(impresiones).where(eq(impresiones.id, id));
    return fila ? aImpresion(fila) : null;
  }

  async buscarParaAnular(id: string): Promise<Impresion | null> {
    const [fila] = await transaccionEnCurso().select().from(impresiones).where(eq(impresiones.id, id)).for('update');
    return fila ? aImpresion(fila) : null;
  }

  async listar(): Promise<Impresion[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(impresiones)
      .orderBy(desc(impresiones.creadoEn), desc(impresiones.folioDesde));
    return filas.map(aImpresion);
  }

  async vigenteQueSeCruza(datos: {
    libro: Libro;
    ejercicio: number;
    desdeMes: number;
    hastaMes: number;
  }): Promise<Impresion | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(impresiones)
      .where(
        and(
          eq(impresiones.libro, datos.libro),
          eq(impresiones.ejercicio, datos.ejercicio),
          isNull(impresiones.anuladaEn),
          lte(impresiones.desdeMes, datos.hastaMes),
          gte(impresiones.hastaMes, datos.desdeMes),
        ),
      )
      .limit(1);
    return fila ? aImpresion(fila) : null;
  }

  async mayorFolioImpreso(libro: Libro): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ mayor: max(impresiones.folioHasta) })
      .from(impresiones)
      .where(eq(impresiones.libro, libro));
    return fila?.mayor ?? 0;
  }

  async marcarAnulada(id: string, datos: DatosDeAnulacion): Promise<void> {
    await transaccionEnCurso().update(impresiones).set(datos).where(eq(impresiones.id, id));
  }

  async ultimoMesDelDiario(): Promise<ClaveDePeriodo | null> {
    const [fila] = await transaccionEnCurso()
      .select({ ejercicio: impresiones.ejercicio, mes: impresiones.hastaMes })
      .from(impresiones)
      .where(and(eq(impresiones.libro, 'diario'), isNull(impresiones.anuladaEn)))
      .orderBy(desc(impresiones.ejercicio), desc(impresiones.hastaMes))
      .limit(1);
    return fila ?? null;
  }
}
