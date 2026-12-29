import { and, eq, isNotNull, sql } from 'drizzle-orm';
import { usuarioDeLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeEntradasPorFacturar } from '../../aplicacion/puertos/entradas-por-facturar.js';
import { documentos } from './documentos.tablas.js';
import { FotosDeValesDrizzle } from './fotos-de-vales.drizzle.js';
import { RenglonesPorFacturarDrizzle } from './renglones-por-facturar.drizzle.js';

/** Lo que identifica y protege a una entrada: su clave, su vale y el candado de su fila. */
export class RepositorioDeEntradasPorFacturarDrizzle implements RepositorioDeEntradasPorFacturar {
  private readonly renglones = new RenglonesPorFacturarDrizzle();
  private readonly fotos = new FotosDeValesDrizzle();

  async reservarClave(clave: string) {
    const transaccion = transaccionEnCurso();
    await transaccion.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(concat_ws(':', 'inventarios.clave', ${clave}::text), 0))`,
    );
    const [fila] = await transaccion
      .select({ documentoId: documentos.id, hashDelContenido: documentos.hashDelContenido })
      .from(documentos)
      .where(and(eq(documentos.claveDeIdempotencia, clave), sql`creado_por = ${sql.raw(usuarioDeLaTransaccion)}`));
    return fila ? { documentoId: fila.documentoId, hashDelContenido: fila.hashDelContenido! } : null;
  }

  async existeVale(proveedorId: string, numero: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: documentos.id })
      .from(documentos)
      .where(
        and(
          eq(documentos.proveedorId, proveedorId),
          isNotNull(documentos.numeroDeVale),
          sql`lower(${documentos.numeroDeVale}) = lower(${numero})`,
          eq(documentos.estado, 'vigente'),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  async bloquear(documentoId: string): Promise<void> {
    await transaccionEnCurso()
      .select({ id: documentos.id })
      .from(documentos)
      .where(eq(documentos.id, documentoId))
      .for('update');
  }

  async tieneDevoluciones(documentoId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: documentos.id })
      .from(documentos)
      .where(
        and(
          eq(documentos.documentoRelacionadoId, documentoId),
          eq(documentos.clase, 'devolucion_por_facturar'),
          eq(documentos.estado, 'vigente'),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  saldos: RepositorioDeEntradasPorFacturar['saldos'] = (id) => this.renglones.saldos(id);
  agregarEstimaciones: RepositorioDeEntradasPorFacturar['agregarEstimaciones'] = (e) =>
    this.renglones.agregarEstimaciones(e);
  renglonesSinPrecio: RepositorioDeEntradasPorFacturar['renglonesSinPrecio'] = (id) => this.renglones.sinPrecio(id);
  agregarRenglonesSinPrecio: RepositorioDeEntradasPorFacturar['agregarRenglonesSinPrecio'] = (id, filas) =>
    this.renglones.agregarSinPrecio(id, filas);
  fotoDe: RepositorioDeEntradasPorFacturar['fotoDe'] = (id) => this.fotos.de(id);
  ponerFoto: RepositorioDeEntradasPorFacturar['ponerFoto'] = (id, foto) => this.fotos.poner(id, foto);
  fotoRepetida: RepositorioDeEntradasPorFacturar['fotoRepetida'] = (archivoId) => this.fotos.repetida(archivoId);
}
