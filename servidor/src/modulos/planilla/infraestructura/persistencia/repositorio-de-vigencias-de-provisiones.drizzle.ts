import { asc, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { VigenciaDeProvisiones, VigenciasDeProvisiones } from '../../aplicacion/puertos/puertos-de-provisiones.js';
import { vigenciasDeProvisiones } from './vigencias-de-provisiones.tablas.js';

/** El primer día del mes siguiente a hoy (fecha de Guatemala): desde ahí rige un cambio de `registrar_provisiones`. */
const PRIMER_DIA_DEL_MES_SIGUIENTE = sql<string>`(date_trunc('month', (now() at time zone 'America/Guatemala')::date) + interval '1 month')::date`;

/** Guarda los cambios de `registrar_provisiones` con su fecha de vigencia (RLS por empresa). */
export class VigenciasDeProvisionesDrizzle implements VigenciasDeProvisiones {
  async agregarCambio(cambio: { registrar: boolean; anterior: boolean }): Promise<void> {
    await transaccionEnCurso()
      .insert(vigenciasDeProvisiones)
      .values({ empresaId: deLaTransaccion.empresa(), rigeDesde: PRIMER_DIA_DEL_MES_SIGUIENTE, ...cambio });
  }

  async listar(): Promise<VigenciaDeProvisiones[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(vigenciasDeProvisiones)
      .orderBy(asc(vigenciasDeProvisiones.rigeDesde), asc(vigenciasDeProvisiones.creadoEn));
    return filas.map(({ rigeDesde, registrar, anterior }) => ({ rigeDesde, registrar, anterior }));
  }
}
