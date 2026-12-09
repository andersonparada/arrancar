import { getTableColumns } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeDatosPatronales } from '../../aplicacion/puertos/repositorio-de-datos-patronales.js';
import type { DatosPatronales } from '../../dominio/datos-patronales.js';
import { datosPatronales } from './datos-patronales.tablas.js';

const { id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...columnasDeDatos } =
  getTableColumns(datosPatronales);

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDeDatosPatronalesDrizzle implements RepositorioDeDatosPatronales {
  async obtener(): Promise<DatosPatronales | null> {
    const [fila] = await transaccionEnCurso().select(columnasDeDatos).from(datosPatronales);
    return fila ?? null;
  }

  /** Al reemplazar, las marcas de `actualizado_*` las pone esta consulta (el `$onUpdate` de Drizzle no corre aquí). */
  async guardar(empresa: string, datos: DatosPatronales): Promise<void> {
    const alActualizar = { ...datos, actualizadoEn: new Date(), actualizadoPor: deLaTransaccion.usuario() };
    await transaccionEnCurso()
      .insert(datosPatronales)
      .values({ ...datos, empresaId: empresa })
      .onConflictDoUpdate({ target: datosPatronales.empresaId, set: alActualizar });
  }
}
