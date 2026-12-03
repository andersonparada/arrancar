import { and, eq, inArray } from 'drizzle-orm';
import { empresaUsuarios, empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { estaInscrita } from '../../../core/compartido/dominio/inscripcion-fiscal.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { datosFiscalesDeEmpresa } from '../../../libro-de-compras/infraestructura/persistencia/datos-fiscales.tablas.js';
import type { ReferenciasDeForma } from '../../aplicacion/puertos/puertos-de-formas.js';
import { AccesoACajasDrizzle } from './referencias-de-cajas.drizzle.js';

/** Lo que una forma de venta referencia: cajas, usuarios de la empresa y su condición de inscrita (§3.9). */
export class ReferenciasDeFormaDrizzle implements ReferenciasDeForma {
  private readonly cajas = new AccesoACajasDrizzle();

  async cajasExisten(ids: readonly string[]): Promise<boolean> {
    return (await this.cajas.cuantasExisten(ids)) === ids.length;
  }

  async cajasVisibles(ids: readonly string[]): Promise<string[]> {
    return this.cajas.visibles(ids);
  }

  async sonDeLaEmpresa(usuarioIds: readonly string[], empresaId: string): Promise<boolean> {
    if (usuarioIds.length === 0) return true;
    const filas = await transaccionEnCurso()
      .select({ usuarioId: empresaUsuarios.usuarioId })
      .from(empresaUsuarios)
      .where(and(eq(empresaUsuarios.empresaId, empresaId), inArray(empresaUsuarios.usuarioId, [...usuarioIds])));
    return filas.length === usuarioIds.length;
  }

  /** El historial fiscal se lee aunque Libro de compras esté apagado: sus tablas existen en toda instalación. */
  async estaInscrita(empresaId: string): Promise<boolean> {
    const tx = transaccionEnCurso();
    const [empresa] = await tx.select({ nit: empresas.nit }).from(empresas).where(eq(empresas.id, empresaId));
    const [historial] = await tx.select({ id: datosFiscalesDeEmpresa.id }).from(datosFiscalesDeEmpresa).limit(1);
    return estaInscrita({ nit: empresa?.nit ?? null, tieneHistorialFiscal: historial !== undefined });
  }
}
