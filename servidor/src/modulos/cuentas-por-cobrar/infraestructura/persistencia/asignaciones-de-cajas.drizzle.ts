import { and, asc, eq, type SQL } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { empresaUsuarios } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { MiembroDeLaEmpresa } from '../../aplicacion/dto/accesos-a-cajas.dto.js';
import type { AsignacionDeCaja, AsignacionesDeCajas } from '../../aplicacion/puertos/asignaciones-de-cajas.js';
import { accesosACajas } from './accesos-a-cajas.tablas.js';
import { cajas } from './cajas.tablas.js';

const columnasDeMiembro = {
  usuarioId: usuarios.id,
  usuario: usuarios.usuario,
  nombres: usuarios.nombres,
  apellidos: usuarios.apellidos,
};

/**
 * La tabla de accesos solo tiene seguridad por empresa; las escrituras solo las deja pasar la base de
 * datos dentro de la ventana de asignación, y `todas` cruza con `cajas` (ya abierta en ella).
 */
export class AsignacionesDeCajasDrizzle implements AsignacionesDeCajas {
  miembros(): Promise<MiembroDeLaEmpresa[]> {
    return this.consultaDeMiembros();
  }

  async miembro(usuarioId: string): Promise<MiembroDeLaEmpresa | null> {
    return (await this.consultaDeMiembros(eq(usuarios.id, usuarioId)))[0] ?? null;
  }

  todas(): Promise<AsignacionDeCaja[]> {
    return transaccionEnCurso()
      .select({ usuarioId: accesosACajas.usuarioId, cajaId: accesosACajas.cajaId })
      .from(accesosACajas)
      .innerJoin(cajas, eq(cajas.id, accesosACajas.cajaId));
  }

  async cajaIdsDelUsuario(usuarioId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ cajaId: accesosACajas.cajaId })
      .from(accesosACajas)
      .innerJoin(cajas, eq(cajas.id, accesosACajas.cajaId))
      .where(eq(accesosACajas.usuarioId, usuarioId));
    return filas.map((fila) => fila.cajaId);
  }

  async asignar({ usuarioId, cajaId }: AsignacionDeCaja): Promise<void> {
    await transaccionEnCurso()
      .insert(accesosACajas)
      .values({ empresaId: deLaTransaccion.empresa(), usuarioId, cajaId });
  }

  async quitar({ usuarioId, cajaId }: AsignacionDeCaja): Promise<void> {
    await transaccionEnCurso()
      .delete(accesosACajas)
      .where(and(eq(accesosACajas.usuarioId, usuarioId), eq(accesosACajas.cajaId, cajaId)));
  }

  private consultaDeMiembros(filtro?: SQL): Promise<MiembroDeLaEmpresa[]> {
    return transaccionEnCurso()
      .select(columnasDeMiembro)
      .from(empresaUsuarios)
      .innerJoin(usuarios, eq(usuarios.id, empresaUsuarios.usuarioId))
      .where(and(eq(empresaUsuarios.empresaId, deLaTransaccion.empresa()), filtro))
      .orderBy(asc(usuarios.usuario));
  }
}
