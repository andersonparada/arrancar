import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { inicioDelPeriodoDeLaPrestacion } from '../../dominio/calculo/finiquito/fechas.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import { leerSaldosParaFiniquito } from './lector-de-saldos-para-finiquito.js';
import type {
  HistorialDeLaPersona,
  LectorDeHistorialDeFiniquito,
  PendientesDeLaPersona,
} from '../../aplicacion/puertos/puertos-de-finiquito.js';

type Fila = Record<string, string | number | boolean | null>;

const lista = (valores: readonly string[], tipo: string) =>
  sql`array[${sql.join(
    valores.map((valor) => sql`${valor}::${sql.raw(tipo)}`),
    sql`, `,
  )}]::${sql.raw(tipo)}[]`;

const historialVacio = (): HistorialDeLaPersona => ({
  recibos: [],
  pagos: [],
  goces: [],
  provisionado: { aguinaldo: 0, bono_14: 0, vacaciones: 0 },
});

type Provision = { aguinaldo: number; bono_14: number; vacaciones: number };

/** La naturaleza de una línea de provisión y la prestación a la que corresponde. */
const PROVISION_DE: Record<string, keyof Provision> = {
  provision_aguinaldo: 'aguinaldo',
  provision_bono_14: 'bono_14',
  provision_vacaciones: 'vacaciones',
};

/**
 * Suma lo provisionado y resta lo pagado de cada prestación; nunca queda negativo. Parte de lo que la empresa tenía
 * provisionado al corte del saldo inicial, que los recibos del sistema no traen (§26.7).
 */
function provisionadoNeto(filas: Fila[], alCorte?: Provision): Provision {
  const saldo: Provision = { aguinaldo: 0, bono_14: 0, vacaciones: 0, ...alCorte };
  for (const fila of filas) {
    const naturaleza = String(fila['naturaleza']);
    const monto = aCentavos(String(fila['monto']));
    const provision = PROVISION_DE[naturaleza];
    if (provision !== undefined) saldo[provision] += monto;
    else if (naturaleza === 'aguinaldo' || naturaleza === 'bono_14') saldo[naturaleza] -= monto;
  }
  return { aguinaldo: Math.max(saldo.aguinaldo, 0), bono_14: Math.max(saldo.bono_14, 0), vacaciones: saldo.vacaciones };
}

const reciboHistorico = (fila: Fila) => ({
  desde: String(fila['periodo_desde']),
  hasta: String(fila['periodo_hasta']),
  baseOrdinaria: aCentavos(String(fila['base_ordinaria'])),
  baseVacaciones: aCentavos(String(fila['base_vacaciones'])),
});

const pendienteDe = (fila: Fila): PendientesDeLaPersona => ({
  novedades: Number(fila['novedades_pendientes']),
  recibosSinAprobar: Number(fila['recibos_sin_aprobar']),
  ordinariaSinAprobar: fila['ordinaria_sin_aprobar'] === true,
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
  };
}

/** Lee lo que las otras planillas aprobadas dicen de cada persona, sin limitar por alcance de localidad y grupo (§23.4.3). */
export class LectorDeHistorialDeFiniquitoDrizzle implements LectorDeHistorialDeFiniquito {
  async historial(planillaId: string, trabajadorIds: string[]): Promise<Map<string, HistorialDeLaPersona>> {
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
    return resultado;
  }

  /** Las líneas de cada persona con lo que declaró su saldo inicial: sus provisiones y el saldo mismo (§26.7). */
  private async anotarPorPersona(resultado: Map<string, HistorialDeLaPersona>, porPersona: Map<string, Fila[]>) {
    const saldos = await leerSaldosParaFiniquito([...resultado.keys()]);
    for (const [trabajadorId, destino] of resultado) {
      const saldo = saldos.get(trabajadorId);
      this.anotarLineas(destino, { filas: porPersona.get(trabajadorId) ?? [], alCorte: saldo?.provisiones });
      if (saldo !== undefined) destino.saldoInicial = saldo.saldo;
    }
  }

  async pendientes(
    planilla: PlanillaParaLeer,
    personas: readonly { trabajadorId: string; fechaDeFin: string }[],
  ): Promise<Map<string, PendientesDeLaPersona>> {
    const resultado = new Map<string, PendientesDeLaPersona>();
    if (personas.length === 0) return resultado;
    const ids = lista(
      personas.map(({ trabajadorId }) => trabajadorId),
      'uuid',
    );
    const fines = lista(
      personas.map(({ fechaDeFin }) => fechaDeFin),
      'date',
    );
    const respuesta = await transaccionEnCurso().execute<Fila>(
      sql`select * from planilla.pendientes_para_finiquito(${planilla.planillaId}::uuid, ${planilla.grupoDePagoId}::uuid, ${ids}, ${fines})`,
    );
    for (const fila of respuesta.rows) resultado.set(String(fila['trabajador_id']), pendienteDe(fila));
    return resultado;
  }

  /** Lo pagado de aguinaldo y Bono 14, las vacaciones gozadas o ya compensadas por un finiquito anterior y lo provisionado que sigue sin pagar. */
  private anotarLineas(destino: HistorialDeLaPersona, datos: { filas: Fila[]; alCorte?: Provision | undefined }): void {
    const { filas, alCorte } = datos;
    for (const fila of filas) {
      const naturaleza = String(fila['naturaleza']);
      const hasta = String(fila['periodo_hasta']);
      if (naturaleza === 'aguinaldo' || naturaleza === 'bono_14') {
        destino.pagos.push({ ...pagoDeLaLinea(fila, naturaleza), hasta });
      }
      if (naturaleza === 'vacaciones_gozadas' || naturaleza === 'vacaciones_compensadas') {
        destino.goces.push({ hasta, dias: String(fila['cantidad'] ?? '0') });
      }
    }
    destino.provisionado = provisionadoNeto(filas, alCorte);
  }
}
