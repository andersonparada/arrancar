import { and, eq, inArray, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { MOVIMIENTO_DE_PROVISION } from '../../dominio/calculo/finiquito/provisionado.js';
import type { TramoDeRelacion } from '../../dominio/calculo/finiquito/tipos.js';
import { provisionadoDelFiniquito } from '../../dominio/provisiones/provisionado-del-finiquito.js';
import { inicioDelPeriodoDeLaPrestacion } from '../../dominio/calculo/finiquito/fechas.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import { lista, pendientesParaFiniquito, type Fila } from './pendientes-para-finiquito.js';
import { anotarAnotaciones } from './anotaciones-para-finiquito.js';
import { leerSaldosParaFiniquito } from './lector-de-saldos-para-finiquito.js';
import { leerGoces } from './consultas-de-goces.drizzle.js';
import { recibos } from './recibos.tablas.js';
import { RepositorioDeProvisionesDrizzle } from './repositorio-de-provisiones.drizzle.js';
import type {
  HistorialDeLaPersona,
  LectorDeHistorialDeFiniquito,
  PendientesDeLaPersona,
} from '../../aplicacion/puertos/puertos-de-finiquito.js';

const historialVacio = (): HistorialDeLaPersona => ({
  recibos: [],
  pagos: [],
  goces: [],
  provisiones: [],
});

async function anotarGoces(historiales: Map<string, HistorialDeLaPersona>): Promise<void> {
  for (const fila of await leerGoces([...historiales.keys()])) {
    historiales.get(String(fila['trabajador_id']))?.goces.push(goceDe(fila));
  }
}

/** Los días de una línea de vacaciones; las que pagan un goce registrado ya se cuentan por el goce. */
function goceDeLaLinea(fila: Fila): { hasta: string; dias: string; relacionId: string } | null {
  const naturaleza = fila['naturaleza'];
  const deVacaciones = naturaleza === 'vacaciones_gozadas' || naturaleza === 'vacaciones_compensadas';
  if (!deVacaciones || fila['de_un_goce'] === true) return null;
  return {
    hasta: String(fila['periodo_hasta']),
    dias: String(fila['cantidad'] ?? '0'),
    relacionId: String(fila['relacion_id']),
  };
}

const reciboHistorico = (fila: Fila) => ({
  relacionId: String(fila['relacion_id']),
  ...(fila['tramos_cubiertos'] !== null && {
    tramosCubiertos: fila['tramos_cubiertos'] as unknown as TramoDeRelacion[],
  }),
  desde: String(fila['periodo_desde']),
  hasta: String(fila['periodo_hasta']),
  baseOrdinaria: aCentavos(String(fila['base_ordinaria'])),
  baseVacaciones: aCentavos(String(fila['base_vacaciones'])),
  ...(Number(fila['comision']) > 0 && { comision: aCentavos(String(fila['comision'])) }),
  ...(Number(fila['gozado']) > 0 && { gozado: aCentavos(String(fila['gozado'])) }),
});

/** El goce registrado: sus días hábiles restan del derecho y, salvo que lo cubra el sueldo, sale del promedio. */
const goceDe = (fila: Fila) => ({
  desde: String(fila['primer_dia']),
  hasta: String(fila['ultimo_dia']),
  dias: String(fila['dias_habiles']),
  saleDeLaVentana: fila['pago'] !== 'con_su_sueldo',
  noRestaDelDerecho: fila['pago'] === 'ya_pagado',
});

/**
 * Lo pagado por una línea de aguinaldo o Bono 14. Las líneas de recibos aprobados antes de que se guardara el período
 * (las de un concepto fijo de la condición) no se migran, porque están congeladas: al leerlas se les asigna el período
 * con la misma regla del cálculo, el que ya había empezado en la fecha de fin del recibo (§26.6).
 */
function pagoDeLaLinea(fila: Fila, naturaleza: 'aguinaldo' | 'bono_14') {
  const delRecibo = fila['periodo_de_prestacion'];
  return {
    prestacion: naturaleza,
    periodo:
      delRecibo === null
        ? inicioDelPeriodoDeLaPrestacion(naturaleza, String(fila['periodo_hasta']))
        : String(delRecibo),
    monto: aCentavos(String(fila['monto'])),
    porCondicion: fila['origen'] === 'condicion',
    ...(fila['cuenta_para'] !== null && { cuentaPara: String(fila['cuenta_para']) }),
  };
}

/** Lo provisionado de una relación por prestación, sin la indemnización. */
function provisionadoDe(relacionId: string, saldos: Awaited<ReturnType<RepositorioDeProvisionesDrizzle['saldos']>>) {
  const provisionado = { aguinaldo: 0, bono_14: 0, vacaciones: 0 };
  for (const saldo of saldos.filter((candidato) => candidato.relacionId === relacionId)) {
    if (saldo.tipo === 'indemnizacion') continue;
    provisionado[saldo.tipo] = provisionadoDelFiniquito({
      saldoDeLaCadenaCentavos: saldo.saldoCentavos,
      devengoPropioCentavos: 0,
    });
  }
  return provisionado;
}

/** Lee lo que las otras planillas aprobadas dicen de cada persona, sin limitar por alcance de localidad y grupo (§23.4.3). */
export class LectorDeHistorialDeFiniquitoDrizzle implements LectorDeHistorialDeFiniquito {
  async historial(
    planillaId: string,
    trabajadorIds: string[],
    relacionIds?: string[],
  ): Promise<Map<string, HistorialDeLaPersona>> {
    const resultado = new Map(trabajadorIds.map((id) => [id, historialVacio()]));
    if (trabajadorIds.length === 0) return resultado;
    const ids = lista(trabajadorIds, 'uuid');
    const consulta = (funcion: string) =>
      transaccionEnCurso().execute<Fila>(sql`select * from ${sql.raw(funcion)}(${planillaId}::uuid, ${ids})`);
    for (const fila of (await consulta('planilla.historial_para_finiquito')).rows) {
      resultado.get(String(fila['trabajador_id']))?.recibos.push(reciboHistorico(fila));
    }
    const porPersona = new Map<string, Fila[]>();
    for (const fila of (await consulta('planilla.prestaciones_para_finiquito')).rows) {
      const id = String(fila['trabajador_id']);
      porPersona.set(id, [...(porPersona.get(id) ?? []), fila]);
    }
    await this.anotarPorPersona(resultado, porPersona);
    await anotarGoces(resultado);
    await this.anotarProvisionado(planillaId, { resultado, relacionIds });
    await anotarAnotaciones(resultado);
    return resultado;
  }

  /**
   * Lo provisionado de la cadena de cada persona sale de la función única del saldo de provisión (la misma del cargo
   * contable), de la relación que esta planilla liquida: así el cómputo y la partida dan la misma cifra. El recibo de un
   * finiquito no devenga provisiones (la relación terminó; lo devengado hasta el fin ya está en la ordinaria aprobada), así
   * que el devengo de la propia planilla es cero; si un día lo tuviera, entraría aquí y en el cargo por la misma función.
   */
  private async anotarProvisionado(
    planillaId: string,
    datos: { resultado: Map<string, HistorialDeLaPersona>; relacionIds: string[] | undefined },
  ): Promise<void> {
    const { resultado, relacionIds: pedidas } = datos;
    const filas = await transaccionEnCurso()
      .select({ trabajadorId: recibos.trabajadorId, relacionId: recibos.relacionId })
      .from(recibos)
      .where(
        and(
          eq(recibos.planillaId, planillaId),
          inArray(recibos.trabajadorId, [...resultado.keys()]),
          pedidas === undefined ? undefined : inArray(recibos.relacionId, pedidas),
        ),
      );
    const saldos = await new RepositorioDeProvisionesDrizzle().saldos({
      relacionIds: filas.map(({ relacionId }) => relacionId),
      al: '9999-12-31',
      cadena: true,
    });
    for (const { trabajadorId, relacionId } of filas) {
      const destino = resultado.get(trabajadorId);
      if (destino !== undefined) destino.provisionado = provisionadoDe(relacionId, saldos);
    }
  }

  /** Las líneas de cada persona con lo que declaró su saldo inicial: sus provisiones y el saldo mismo (§26.7). */
  private async anotarPorPersona(resultado: Map<string, HistorialDeLaPersona>, porPersona: Map<string, Fila[]>) {
    const saldos = await leerSaldosParaFiniquito([...resultado.keys()]);
    for (const [trabajadorId, destino] of resultado) {
      const saldo = saldos.get(trabajadorId);
      this.anotarLineas(destino, porPersona.get(trabajadorId) ?? []);
      if (saldo === undefined) continue;
      destino.saldoInicial = saldo.saldo;
      destino.provisionesDelSaldo = saldo.provisiones;
    }
  }

  pendientes(
    planilla: PlanillaParaLeer,
    personas: readonly { trabajadorId: string; fechaDeFin: string }[],
  ): Promise<Map<string, PendientesDeLaPersona>> {
    return pendientesParaFiniquito(planilla, personas);
  }

  async conReintegroPorPagar(personas: readonly { trabajadorId: string; fechaDeFin: string }[]): Promise<Set<string>> {
    const debidos = new Set<string>();
    for (const { trabajadorId, fechaDeFin } of personas) {
      const { rows } = await transaccionEnCurso().execute<{ debe: boolean }>(
        sql`select planilla.debe_reintegro_en_la_relacion(${trabajadorId}::uuid, ${fechaDeFin}::date) as debe`,
      );
      if (rows[0]?.debe === true) debidos.add(trabajadorId);
    }
    return debidos;
  }

  async nombres(trabajadorIds: readonly string[]): Promise<Map<string, string>> {
    if (trabajadorIds.length === 0) return new Map();
    const { rows } = await transaccionEnCurso().execute<{ id: string; nombre: string }>(sql`
      select t.id, te.nombre_mostrar as nombre from planilla.trabajadores t
        join terceros.terceros te on te.id = t.tercero_id
       where t.id in (${sql.join(
         trabajadorIds.map((id) => sql`${id}::uuid`),
         sql`, `,
       )})`);
    return new Map(rows.map(({ id, nombre }) => [id, nombre]));
  }

  /** Lo pagado de aguinaldo y Bono 14, las vacaciones gozadas o ya compensadas por un finiquito anterior y lo provisionado que sigue sin pagar. */
  private anotarLineas(destino: HistorialDeLaPersona, filas: Fila[]): void {
    for (const fila of filas) {
      const naturaleza = String(fila['naturaleza']);
      const hasta = String(fila['periodo_hasta']);
      const relacionId = String(fila['relacion_id']);
      if (naturaleza === 'aguinaldo' || naturaleza === 'bono_14') {
        destino.pagos.push({ ...pagoDeLaLinea(fila, naturaleza), hasta, relacionId });
      }
      const goce = goceDeLaLinea(fila);
      if (goce !== null) destino.goces.push(goce);
      const movimiento = MOVIMIENTO_DE_PROVISION[naturaleza];
      if (movimiento !== undefined) {
        const monto = aCentavos(String(fila['monto']));
        destino.provisiones.push({ ...movimiento, monto, hasta, relacionId });
      }
    }
  }
}
