import { asc, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  VariableConVigencia,
  VigenciaDeProvisiones,
  VigenciasDeProvisiones,
} from '../../aplicacion/puertos/puertos-de-provisiones.js';
import { vigenciasDeProvisiones } from './vigencias-de-provisiones.tablas.js';

/** El primer día del mes siguiente a hoy (fecha de Guatemala): desde ahí rige un cambio de `registrar_provisiones`. */
const PRIMER_DIA_DEL_MES_SIGUIENTE = sql<string>`(date_trunc('month', (now() at time zone 'America/Guatemala')::date) + interval '1 month')::date`;

/** Hoy, en la fecha de Guatemala: desde ahí rige un cambio de `separar_no_deducibles`. */
const HOY = sql<string>`(now() at time zone 'America/Guatemala')::date`;

/** Guarda los cambios de `registrar_provisiones` con su fecha de vigencia (RLS por empresa). */
export class VigenciasDeProvisionesDrizzle implements VigenciasDeProvisiones {
  async agregarCambio(cambio: { variable: VariableConVigencia; registrar: boolean; anterior: boolean }): Promise<void> {
    const rigeDesde = cambio.variable === 'registrar_provisiones' ? PRIMER_DIA_DEL_MES_SIGUIENTE : HOY;
    await transaccionEnCurso()
      .insert(vigenciasDeProvisiones)
      .values({ empresaId: deLaTransaccion.empresa(), rigeDesde, ...cambio });
  }

  async listar(): Promise<VigenciaDeProvisiones[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(vigenciasDeProvisiones)
      .orderBy(asc(vigenciasDeProvisiones.rigeDesde), asc(vigenciasDeProvisiones.creadoEn));
    return filas.map(({ variable, rigeDesde, registrar, anterior }) => ({
      variable: variable as VariableConVigencia,
      rigeDesde,
      registrar,
      anterior,
    }));
  }
}
