import { and, asc, desc, eq, getTableColumns, inArray } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { PrecioDeLaborDto } from '../../aplicacion/dto/labor.dto.js';
import type { PrecioNuevo, RepositorioDePrecios } from '../../aplicacion/puertos/puertos-de-labores.js';
import type { PrecioVigente } from '../../dominio/reglas-de-precio.js';
import { preciosDeLabor } from './labores.tablas.js';

const { creadoEn, actualizadoEn, creadoPor, actualizadoPor, empresaId, anuladoEn, anuladoPor, ...columnas } =
  getTableColumns(preciosDeLabor);

export class RepositorioDePreciosDeLaborDrizzle implements RepositorioDePrecios {
  async vigentes(formaIds: readonly string[]): Promise<PrecioVigente[]> {
    if (formaIds.length === 0) return [];
    const { id, formaDeLaborId, localidadId, precio, vigenteDesde, motivo } = preciosDeLabor;
    return transaccionEnCurso()
      .select({ id, formaDeLaborId, localidadId, precio, vigenteDesde, motivo })
      .from(preciosDeLabor)
      .where(and(eq(preciosDeLabor.estado, 'vigente'), inArray(preciosDeLabor.formaDeLaborId, [...formaIds])))
      .orderBy(asc(preciosDeLabor.vigenteDesde));
  }

  async agregar(precio: PrecioNuevo): Promise<void> {
    await transaccionEnCurso().insert(preciosDeLabor).values(precio);
  }

  async anular(id: string, motivo: string): Promise<void> {
    await transaccionEnCurso()
      .update(preciosDeLabor)
      .set({
        estado: 'anulado',
        anuladoEn: new Date(),
        anuladoPor: deLaTransaccion.usuario(),
        motivoDeAnulacion: motivo,
      })
      .where(eq(preciosDeLabor.id, id));
  }

  listar(formaDeLaborId: string | null): Promise<PrecioDeLaborDto[]> {
    const consulta = this.consulta().orderBy(desc(preciosDeLabor.vigenteDesde), desc(preciosDeLabor.creadoEn));
    return formaDeLaborId ? consulta.where(eq(preciosDeLabor.formaDeLaborId, formaDeLaborId)) : consulta;
  }

  async obtener(id: string): Promise<PrecioDeLaborDto> {
    const [fila] = await this.consulta().where(eq(preciosDeLabor.id, id));
    if (!fila) throw new RecursoNoEncontrado('El precio');
    return fila;
  }

  private consulta() {
    return transaccionEnCurso()
      .select({ ...columnas, localidadNombre: localidades.nombre })
      .from(preciosDeLabor)
      .leftJoin(localidades, eq(preciosDeLabor.localidadId, localidades.id))
      .$dynamic();
  }
}
