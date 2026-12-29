import { and, asc, eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { SecretoCifrado } from '../../../core/secretos/aplicacion/puertos/cifrador-de-secretos.js';
import type {
  CambiosDeConexion,
  CredencialGuardada,
  NuevaConexion,
  RepositorioDeConexiones,
} from '../../aplicacion/puertos/repositorio-de-conexiones.js';
import type { Conexion } from '../../dominio/conexion.js';
import { conexiones, credenciales } from './conexiones.tablas.js';

function aConexion(fila: typeof conexiones.$inferSelect): Conexion {
  const { empresaId: _e, creadoEn: _c, actualizadoEn: _a, creadoPor: _cp, actualizadoPor: _ap, ...datos } = fila;
  return datos as Conexion;
}

const claveDe = (conexionId: string, campo: string) =>
  and(eq(credenciales.conexionId, conexionId), eq(credenciales.campo, campo));

export class RepositorioDeConexionesDrizzle implements RepositorioDeConexiones {
  async listar(): Promise<Conexion[]> {
    const filas = await transaccionEnCurso().select().from(conexiones).orderBy(asc(conexiones.nombre));
    return filas.map(aConexion);
  }

  async buscar(id: string): Promise<Conexion | null> {
    const [fila] = await transaccionEnCurso().select().from(conexiones).where(eq(conexiones.id, id)).for('update');
    return fila ? aConexion(fila) : null;
  }

  async consultar(id: string): Promise<Conexion | null> {
    const [fila] = await transaccionEnCurso().select().from(conexiones).where(eq(conexiones.id, id));
    return fila ? aConexion(fila) : null;
  }

  async crear(nueva: NuevaConexion): Promise<Conexion> {
    const [fila] = await transaccionEnCurso()
      .insert(conexiones)
      .values({ ...nueva, empresaId: deLaTransaccion.empresa() })
      .returning();
    return aConexion(fila!);
  }

  async cambiar(id: string, cambios: CambiosDeConexion): Promise<void> {
    await transaccionEnCurso().update(conexiones).set(cambios).where(eq(conexiones.id, id));
  }

  credenciales(conexionId?: string): Promise<CredencialGuardada[]> {
    return transaccionEnCurso()
      .select({
        conexionId: credenciales.conexionId,
        campo: credenciales.campo,
        cifrado: credenciales.cifrado,
        iv: credenciales.iv,
        versionDeClave: credenciales.versionDeClave,
        cambiadaEn: credenciales.actualizadoEn,
        cambiadaPor: usuarios.usuario,
      })
      .from(credenciales)
      .leftJoin(usuarios, eq(usuarios.id, credenciales.actualizadoPor))
      .where(conexionId ? eq(credenciales.conexionId, conexionId) : undefined)
      .orderBy(asc(credenciales.campo));
  }

  async guardarCredencial(conexionId: string, { campo, ...secreto }: SecretoCifrado & { campo: string }) {
    const tx = transaccionEnCurso();
    const cambiadas = await tx
      .update(credenciales)
      .set(secreto)
      .where(claveDe(conexionId, campo))
      .returning({ campo: credenciales.campo });
    if (cambiadas.length > 0) return;
    await tx.insert(credenciales).values({ ...secreto, conexionId, campo, empresaId: deLaTransaccion.empresa() });
  }

  async recifrarCredencial(leida: CredencialGuardada, nueva: SecretoCifrado): Promise<boolean> {
    const { conexionId, campo, iv, versionDeClave } = leida;
    const laLeida = [claveDe(conexionId, campo), eq(credenciales.iv, iv)];
    const cambiadas = await transaccionEnCurso()
      .update(credenciales)
      .set({
        cifrado: nueva.cifrado,
        iv: nueva.iv,
        versionDeClave: nueva.versionDeClave,
        actualizadoEn: sql`${credenciales.actualizadoEn}`,
        actualizadoPor: sql`${credenciales.actualizadoPor}`,
      })
      .where(and(...laLeida, eq(credenciales.versionDeClave, versionDeClave)))
      .returning({ campo: credenciales.campo });
    return cambiadas.length > 0;
  }

  async borrarCredenciales(conexionId: string): Promise<void> {
    await transaccionEnCurso().delete(credenciales).where(eq(credenciales.conexionId, conexionId));
  }
}
