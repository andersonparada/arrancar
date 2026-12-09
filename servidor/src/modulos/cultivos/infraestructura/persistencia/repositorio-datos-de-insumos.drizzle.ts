import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDatosDeInsumos } from '../../aplicacion/puertos/datos-de-insumos.js';
import type { DatosDeInsumo } from '../../dominio/datos-de-insumo.js';
import { datosDeInsumos } from './datos-de-insumos.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDatosDeInsumosDrizzle implements RepositorioDatosDeInsumos {
  async guardar(empresaId: string, { articuloId, ...datos }: DatosDeInsumo): Promise<void> {
    await transaccionEnCurso()
      .insert(datosDeInsumos)
      .values({ ...datos, articuloId, empresaId })
      .onConflictDoUpdate({ target: [datosDeInsumos.articuloId, datosDeInsumos.empresaId], set: datos });
  }
}
