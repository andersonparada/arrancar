import { and, asc, eq } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { empresaUsuarios } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { ConsultasDeAccesosACajas, UsuarioConAcceso } from '../../aplicacion/puertos/puertos-de-cajas.js';
import { accesosACajas } from './accesos-a-cajas.tablas.js';
import { cajas } from './cajas.tablas.js';

/**
 * La tabla de accesos solo tiene seguridad por empresa (muestra todas las filas de la empresa); el `join` con `cajas`
 * aplica su alcance, así nunca aparece una caja que el operador no ve.
 */
export class ConsultasDeAccesosACajasDrizzle implements ConsultasDeAccesosACajas {
  async usuariosConAcceso(cajaId: string): Promise<UsuarioConAcceso[]> {
    return transaccionEnCurso()
      .select({ usuarioId: accesosACajas.usuarioId, usuario: usuarios.usuario })
      .from(accesosACajas)
      .innerJoin(cajas, eq(cajas.id, accesosACajas.cajaId))
      .innerJoin(usuarios, eq(usuarios.id, accesosACajas.usuarioId))
      .where(eq(accesosACajas.cajaId, cajaId))
      .orderBy(asc(usuarios.usuario));
  }

  async tieneAsignada(usuarioId: string, cajaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ usuarioId: accesosACajas.usuarioId })
      .from(accesosACajas)
      .where(and(eq(accesosACajas.usuarioId, usuarioId), eq(accesosACajas.cajaId, cajaId)));
    return fila !== undefined;
  }

  async trabajaEnLaEmpresa(usuarioId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ usuarioId: empresaUsuarios.usuarioId })
      .from(empresaUsuarios)
      .where(and(eq(empresaUsuarios.empresaId, deLaTransaccion.empresa()), eq(empresaUsuarios.usuarioId, usuarioId)));
    return fila !== undefined;
  }
}
