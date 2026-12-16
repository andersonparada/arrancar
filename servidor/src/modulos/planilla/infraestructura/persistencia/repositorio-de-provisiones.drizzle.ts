import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultaDeSaldos,
  MovimientoGuardado,
  MovimientoPorAgregar,
  RepositorioDeProvisiones,
  SaldoDeProvision,
} from '../../aplicacion/puertos/puertos-de-provisiones.js';
import { TIPOS_DE_PROVISION, type TipoDeProvision } from '../../dominio/provisiones/movimiento-de-provision.js';
import { claveDeConceptoDeProvision } from '../../dominio/provisiones/tipo-de-provision.js';
import { conceptos } from './conceptos.tablas.js';
import { movimientosDeProvision } from './movimientos-de-provision.tablas.js';

type FilaDeSaldo = {
  relacion_id: string;
  trabajador_id: string;
  tercero_id: string;
  tipo: TipoDeProvision;
  saldo: string;
  antiguedad_desde: string;
  fecha_de_fin: string | null;
  causa_de_fin: string | null;
  tipo_de_contrato: SaldoDeProvision['tipoDeContrato'];
  miembros_de_la_cadena: number;
  con_cargos: boolean;
  con_finiquito: boolean;
  devengado_del_periodo: string;
  pagado_del_periodo: string;
};

const idsComoArreglo = (ids: readonly string[]) =>
  ids.length === 0
    ? sql`null::uuid[]`
    : sql`array[${sql.join(
        ids.map((id) => sql`${id}::uuid`),
        sql`, `,
      )}]::uuid[]`;

const fechaONula = (fecha: string | undefined) => (fecha === undefined ? sql`null::date` : sql`${fecha}::date`);

function aSaldo(fila: FilaDeSaldo): SaldoDeProvision {
  return {
    relacionId: fila.relacion_id,
    trabajadorId: fila.trabajador_id,
    terceroId: fila.tercero_id,
    tipo: fila.tipo,
    saldoCentavos: aCentavos(fila.saldo),
    antiguedadDesde: fila.antiguedad_desde,
    fechaDeFin: fila.fecha_de_fin,
    causaDeFin: fila.causa_de_fin,
    tipoDeContrato: fila.tipo_de_contrato,
    miembrosDeLaCadena: fila.miembros_de_la_cadena,
    conCargos: fila.con_cargos,
    conFiniquito: fila.con_finiquito,
    devengadoDelPeriodoCentavos: aCentavos(fila.devengado_del_periodo),
    pagadoDelPeriodoCentavos: aCentavos(fila.pagado_del_periodo),
  };
}

/** Guarda y lee lo que las planillas hicieron con las provisiones; el saldo sale de `planilla.saldos_de_provision`. */
export class RepositorioDeProvisionesDrizzle implements RepositorioDeProvisiones {
  async saldos(consulta: ConsultaDeSaldos): Promise<SaldoDeProvision[]> {
    const relaciones = consulta.relacionIds === undefined ? sql`null::uuid[]` : idsComoArreglo(consulta.relacionIds);
    if (consulta.relacionIds?.length === 0) return [];
    const { al, cortes, cadena = false, soloContables = false } = consulta;
    const respuesta = await transaccionEnCurso().execute<FilaDeSaldo>(
      sql`select * from planilla.saldos_de_provision(${relaciones}, ${al}::date, ${fechaONula(cortes?.aguinaldo)},
        ${fechaONula(cortes?.bono14)}, ${cadena}, ${soloContables})`,
    );
    return respuesta.rows.map(aSaldo);
  }

  async saldosBloqueando(consulta: ConsultaDeSaldos & { relacionIds: readonly string[] }): Promise<SaldoDeProvision[]> {
    const transaccion = transaccionEnCurso();
    for (const id of [...new Set(consulta.relacionIds)].sort()) {
      await transaccion.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`provision:${id}`}, 0))`);
    }
    return this.saldos(consulta);
  }

  saldosDeLaEmpresa(al: string, opciones: { soloContables?: boolean } = {}) {
    return this.saldos({ al, ...opciones });
  }

  async agregar(datos: { planillaId: string; fecha: string }, movimientos: readonly MovimientoPorAgregar[]) {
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
          contable: movimiento.contable,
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
      contable: fila.contable,
      fecha: fila.fecha,
    }));
  }

  async reversar(planillaId: string): Promise<void> {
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
          fecha: movimiento.fecha,
          contable: movimiento.contable,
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
