import { eq, sql } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { deLaTransaccion } from '../../core/base-datos/columnas.js';
import { bd } from '../../core/base-datos/conexion.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { empresas } from '../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuariosSinTransaccion, verificadorDeCredencial } from '../../core/identidad/contexto.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { EmpresasDeLaInstalacion } from '../aplicacion/almacen-de-credenciales.js';
import type { ConfirmacionDeContrasena, NitDeLaEmpresa } from '../aplicacion/puertos/servicios-de-conexion.js';

/** La misma verificación con freno de intentos que usa la autorización de una segunda persona. */
export class ConfirmacionDeContrasenaPropia implements ConfirmacionDeContrasena {
  async confirmar({ usuarioId, empresaId }: Operador, contrasena: string): Promise<void> {
    const usuario = await usuariosSinTransaccion.buscar(Identificador.desde(usuarioId));
    await verificadorDeCredencial.verificar({
      usuario: usuario?.instantanea().nombreDeUsuario.valor ?? '',
      contrasena,
      claveDeLimite: 'facturacion-fel.credenciales',
      empresaId,
      solicitanteId: usuarioId,
      perteneceALaEmpresa: () => Promise.resolve(true),
    });
  }
}

export async function nombreDeLaEmpresaEnCurso(): Promise<string> {
  const [fila] = await transaccionEnCurso()
    .select({ nombre: empresas.nombre })
    .from(empresas)
    .where(eq(empresas.id, sql`${deLaTransaccion.empresa()}`));
  return fila!.nombre;
}

export class NitDeLaEmpresaDrizzle implements NitDeLaEmpresa {
  /** Con la fila compartida hasta el final de la transacción: el NIT no cambia mientras se activa la conexión. */
  async obtener(): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nit: empresas.nit })
      .from(empresas)
      .where(eq(empresas.id, sql`${deLaTransaccion.empresa()}`))
      .for('share');
    return fila?.nit ?? null;
  }
}

/** Todas, también las de otras cuentas: la función de core es la que soporte ya usa. */
export class EmpresasDeLaInstalacionDrizzle implements EmpresasDeLaInstalacion {
  async todas() {
    const { rows } = await bd.execute<{ id: string; cuenta_id: string }>(
      sql`select id, cuenta_id from core.todas_las_empresas()`,
    );
    return rows.map((fila) => ({ empresaId: fila.id, cuentaId: fila.cuenta_id }));
  }
}
