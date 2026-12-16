import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { MovimientoGuardado, RepositorioDeProvisiones } from '../../aplicacion/puertos/puertos-de-provisiones.js';
import { llaveDeSaldo } from '../../dominio/provisiones/cargo-a-provisiones.js';
import {
  TIPOS_DE_PROVISION,
  type MovimientoDeProvision,
  type TipoDeProvision,
} from '../../dominio/provisiones/movimiento-de-provision.js';
import { claveDeConceptoDeProvision } from '../../dominio/provisiones/tipo-de-provision.js';
import { conceptos } from './conceptos.tablas.js';
import { movimientosDeProvision } from './movimientos-de-provision.tablas.js';

type FilaDeSaldo = {
  relacion_id: string;
  trabajador_id: string;
  tercero_id: string;
  tipo: TipoDeProvision;
  saldo: string;
};

const idsComoArreglo = (ids: readonly string[]) =>
  sql`array[${sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  )}]::uuid[]`;

/** Guarda y lee lo que las planillas hicieron con las provisiones; el saldo sale de `planilla.saldos_de_provision`. */
export class RepositorioDeProvisionesDrizzle implements RepositorioDeProvisiones {
  async saldosBloqueando(relacionIds: readonly string[], al: string): Promise<Map<string, number>> {
    if (relacionIds.length === 0) return new Map();
    const transaccion = transaccionEnCurso();
    for (const id of [...new Set(relacionIds)].sort()) {
      await transaccion.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`provision:${id}`}, 0))`);
    }
    const respuesta = await transaccion.execute<FilaDeSaldo>(
      sql`select * from planilla.saldos_de_provision(${idsComoArreglo([...new Set(relacionIds)])}, ${al}::date)`,
    );
    return new Map(respuesta.rows.map((fila) => [llaveDeSaldo(fila.relacion_id, fila.tipo), aCentavos(fila.saldo)]));
  }

  async saldosDeLaEmpresa(al: string) {
    const respuesta = await transaccionEnCurso().execute<FilaDeSaldo>(
      sql`select * from planilla.saldos_de_provision(null, ${al}::date)`,
    );
    return respuesta.rows.map((fila) => ({
      relacionId: fila.relacion_id,
      trabajadorId: fila.trabajador_id,
      terceroId: fila.tercero_id,
      tipo: fila.tipo,
      saldoCentavos: aCentavos(fila.saldo),
    }));
  }

  async agregar(datos: { planillaId: string; fecha: string }, movimientos: readonly MovimientoDeProvision[]) {
    if (movimientos.length === 0) return;
    await transaccionEnCurso()
      .insert(movimientosDeProvision)
      .values(
        movimientos.map((movimiento) => ({
          empresaId: deLaTransaccion.empresa(),
          planillaId: datos.planillaId,
          relacionId: movimiento.relacionId,
          tipo: movimiento.tipo,
          clase: movimiento.clase,
          monto: deCentavos(movimiento.montoCentavos),
          fecha: datos.fecha,
        })),
      );
  }

  async deLaPlanilla(planillaId: string): Promise<MovimientoGuardado[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(movimientosDeProvision)
      .where(and(eq(movimientosDeProvision.planillaId, planillaId), eq(movimientosDeProvision.reversa, false)))
      .orderBy(asc(movimientosDeProvision.creadoEn));
    return filas.map((fila) => ({
      relacionId: fila.relacionId,
      tipo: fila.tipo,
      clase: fila.clase,
      montoCentavos: aCentavos(fila.monto),
      reversa: fila.reversa,
    }));
  }

  async reversar(planillaId: string, fecha: string): Promise<void> {
    const originales = await this.deLaPlanilla(planillaId);
    if (originales.length === 0) return;
    await transaccionEnCurso()
      .insert(movimientosDeProvision)
      .values(
        originales.map((movimiento) => ({
          empresaId: deLaTransaccion.empresa(),
          planillaId,
          relacionId: movimiento.relacionId,
          tipo: movimiento.tipo,
          clase: movimiento.clase,
          monto: deCentavos(movimiento.montoCentavos),
          fecha,
          reversa: true,
        })),
      );
  }

  async conceptosDeProvision(): Promise<Map<TipoDeProvision, string>> {
    const claves = TIPOS_DE_PROVISION.map(claveDeConceptoDeProvision);
    const filas = await transaccionEnCurso()
      .select({ id: conceptos.id, clave: conceptos.claveDeSistema })
      .from(conceptos)
      .where(inArray(conceptos.claveDeSistema, claves));
    const resultado = new Map<TipoDeProvision, string>();
    for (const tipo of TIPOS_DE_PROVISION) {
      const fila = filas.find(({ clave }) => clave === claveDeConceptoDeProvision(tipo));
      if (fila) resultado.set(tipo, fila.id);
    }
    return resultado;
  }
}
