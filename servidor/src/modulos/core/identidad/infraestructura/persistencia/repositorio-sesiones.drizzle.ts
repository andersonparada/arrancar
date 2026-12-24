import { and, eq, gt, lt, sql } from 'drizzle-orm';
import type { BaseDatos } from '../../../base-datos/conexion.js';
import type { CierreDeSesiones } from '../../aplicacion/puertos/cierre-de-sesiones.js';
import type { NuevaSesion, RepositorioSesiones, SesionVigente } from '../../aplicacion/puertos/repositorio-sesiones.js';
import { nombreCompleto } from './consultas-usuarios.drizzle.js';
import { sesiones, usuarios } from './usuarios.tablas.js';

/** Las sesiones se usan antes de saber la empresa, así que van por la conexión directa. */
export class RepositorioSesionesDrizzle implements RepositorioSesiones, CierreDeSesiones {
  constructor(private readonly bd: BaseDatos) {}

  /**
   * El candado compartido sobre el usuario ordena esto con el cambio de contraseña: si el cambio va primero, espera a
   * que se confirme y ya no encuentra el hash; si va después, el cambio espera y luego cierra esta sesión.
   */
  async abrir({ huella, hashVerificado, ...sesion }: NuevaSesion): Promise<boolean> {
    return this.bd.transaction(async (tx) => {
      const [vigente] = await tx
        .select({ id: usuarios.id })
        .from(usuarios)
        .where(
          and(
            eq(usuarios.id, sesion.usuarioId),
            eq(usuarios.hashContrasena, hashVerificado),
            eq(usuarios.activo, true),
          ),
        )
        .for('share');
      if (!vigente) return false;
      await tx.insert(sesiones).values({ ...sesion, hashToken: huella });
      return true;
    });
  }

  async buscarVigente(huella: string): Promise<SesionVigente | null> {
    const [fila] = await this.bd
      .select({
        sesionId: sesiones.id,
        empresaActivaId: sesiones.empresaActivaId,
        expiraEn: sesiones.expiraEn,
        usuario: {
          id: usuarios.id,
          usuario: usuarios.usuario,
          nombre: nombreCompleto,
          esSuperacceso: usuarios.esSuperacceso,
          debeCambiarContrasena: usuarios.debeCambiarContrasena,
          cuentasPorEstrenar: sql<string[]>`array(
            select c.id from core.cuentas c
             where c.propietario_del_alta_id = "usuarios"."id"
               and c.propietario_ya_existia and c.alta_terminada_en is null)`,
        },
      })
      .from(sesiones)
      .innerJoin(usuarios, eq(usuarios.id, sesiones.usuarioId))
      .where(and(eq(sesiones.hashToken, huella), gt(sesiones.expiraEn, new Date()), eq(usuarios.activo, true)));
    return fila ?? null;
  }

  async fijarEmpresaActiva(sesionId: string, empresaId: string): Promise<void> {
    await this.bd.update(sesiones).set({ empresaActivaId: empresaId }).where(eq(sesiones.id, sesionId));
  }

  async extender(sesionId: string, expiraEn: Date): Promise<void> {
    await this.bd.update(sesiones).set({ expiraEn }).where(eq(sesiones.id, sesionId));
  }

  async cerrar(huella: string): Promise<void> {
    await this.bd.delete(sesiones).where(eq(sesiones.hashToken, huella));
  }

  async cerrarTodasDe(usuarioId: string): Promise<void> {
    await this.bd.delete(sesiones).where(eq(sesiones.usuarioId, usuarioId));
  }

  async cerrarVencidas(): Promise<void> {
    await this.bd.delete(sesiones).where(lt(sesiones.expiraEn, new Date()));
  }
}
