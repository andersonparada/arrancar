import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioAsuetosDeEmpresa } from '../../aplicacion/puertos/repositorio-asuetos-de-empresa.js';
import type { AsuetoDeEmpresa, AsuetoDeEmpresaId } from '../../dominio/asueto-de-empresa.js';
import { mapeadorDeAsuetoDeEmpresa } from './asueto-de-empresa.mapeador.js';
import { asuetosDeEmpresa } from './asuetos-de-empresa.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioAsuetosDeEmpresaDrizzle implements RepositorioAsuetosDeEmpresa {
  async buscar(id: AsuetoDeEmpresaId): Promise<AsuetoDeEmpresa | null> {
    const [fila] = await transaccionEnCurso().select().from(asuetosDeEmpresa).where(eq(asuetosDeEmpresa.id, id.valor));
    return fila ? mapeadorDeAsuetoDeEmpresa.aEntidad(fila) : null;
  }

  async agregar(asuetoDeEmpresa: AsuetoDeEmpresa): Promise<void> {
    await transaccionEnCurso().insert(asuetosDeEmpresa).values(mapeadorDeAsuetoDeEmpresa.aFila(asuetoDeEmpresa));
  }

  async guardar(asuetoDeEmpresa: AsuetoDeEmpresa): Promise<void> {
    await transaccionEnCurso()
      .update(asuetosDeEmpresa)
      .set(mapeadorDeAsuetoDeEmpresa.aFila(asuetoDeEmpresa))
      .where(eq(asuetosDeEmpresa.id, asuetoDeEmpresa.id.valor));
  }

  async eliminar(asuetoDeEmpresa: AsuetoDeEmpresa): Promise<void> {
    await transaccionEnCurso().delete(asuetosDeEmpresa).where(eq(asuetosDeEmpresa.id, asuetoDeEmpresa.id.valor));
  }
}
