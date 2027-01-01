import { and, asc, between, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type {
  ConsultasDeGoces,
  ConsultasDeGocesDelCalculo,
  ConsultasDeOrdinariasDelGoce,
  GocePorPagar,
  OrdinariaAntesDelGoce,
  CruceDelGoce,
  GoceRegistrado,
  OrdinariaDelGoce,
} from '../../aplicacion/puertos/puertos-de-vacaciones.js';
import { salariosPagadosQueBajan } from '../../dominio/calculo/rebaja-por-goce.js';
import type { PagoDeVacaciones } from '../../dominio/datos-de-novedad.js';
import { sumarDias, type Periodo } from '../../dominio/periodos-de-planilla.js';
import type { SalarioDeLaCondicion } from '../../dominio/vacaciones/reglas-del-goce.js';
import { bloquearPersonas } from './bloquear-personas.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { novedades } from './novedades.tablas.js';
import { recibos } from './recibos.tablas.js';
import { salariosDeLasCondiciones } from './salarios-de-la-condicion.drizzle.js';
import { lista, type Fila } from './pendientes-para-finiquito.js';

export class ConsultasDeGocesDrizzle
  implements ConsultasDeGoces, ConsultasDeGocesDelCalculo, ConsultasDeOrdinariasDelGoce
{
  salarios(trabajadorId: string, rango: Periodo): Promise<SalarioDeLaCondicion[]> {
    return salariosDeLasCondiciones(trabajadorId, rango);
  }

  async ordinarias(trabajadorId: string, { desde, hasta }: Periodo): Promise<OrdinariaDelGoce[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select numero, estado, cubre, descansos::text[] as descansos, semanas_de_asueto::text[] as semanas, salarios
            from planilla.ordinarias_del_goce(${trabajadorId}::uuid, ${desde}::date, ${hasta}::date)`,
    );
    return rows.map(ordinariaDe);
  }

  async ordinariasAntesDelGoce(
    { trabajadorId, registradoEn }: { trabajadorId: string; registradoEn: Date },
    { desde, hasta }: Periodo,
  ): Promise<OrdinariaAntesDelGoce[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select grupo_de_pago_id, periodo_desde::text as desde, periodo_hasta::text as hasta,
                 fecha_de_devengo::text as devengo
            from planilla.ordinarias_antes_del_goce(${trabajadorId}::uuid, ${desde}::date, ${hasta}::date,
                                                    ${registradoEn.toISOString()}::timestamptz)`,
    );
    return rows.map((fila) => ({
      grupoDePagoId: String(fila['grupo_de_pago_id']),
      desde: String(fila['desde']),
      hasta: String(fila['hasta']),
      fechaDeDevengo: String(fila['devengo']),
    }));
  }

  async queSaltaron(novedadId: string): Promise<{ planillaId: string; numero: number }[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select planilla_id, numero from planilla.ordinarias_que_saltaron_el_goce(${novedadId}::uuid)`,
    );
    return rows.map((fila) => ({ planillaId: String(fila['planilla_id']), numero: Number(fila['numero']) }));
  }

  async finiquitos(trabajadorId: string, fecha: string): Promise<string[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select id from planilla.finiquitos_del_goce(${trabajadorId}::uuid, ${fecha}::date) as id`,
    );
    return rows.map((fila) => String(fila['id']));
  }

  bloquearPersonas(trabajadorIds: string[]): Promise<void> {
    return bloquearPersonas(trabajadorIds);
  }

  async deLasPersonas(trabajadorIds: readonly string[], rango: Periodo): Promise<GoceRegistrado[]> {
    return (await leerGoces(trabajadorIds, rango)).map((fila) => ({
      novedadId: String(fila['novedad_id']),
      trabajadorId: String(fila['trabajador_id']),
      primerDia: String(fila['primer_dia']),
      ultimoDia: String(fila['ultimo_dia']),
      pago: fila['pago'] as PagoDeVacaciones,
    }));
  }

  async sinPagar(trabajadorIds: readonly string[], { desde, hasta }: Periodo): Promise<Set<string>> {
    if (trabajadorIds.length === 0) return new Set();
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select trabajador_id from planilla.goces_sin_pagar(${lista(trabajadorIds, 'uuid')}, ${desde}::date, ${hasta}::date)`,
    );
    return new Set(rows.map((fila) => String(fila['trabajador_id'])));
  }

  async porPagar(planilla: PlanillaParaLeer): Promise<GocePorPagar[]> {
    const filas = await transaccionEnCurso()
      .select({
        id: novedades.id,
        trabajadorId: novedades.trabajadorId,
        fecha: novedades.fecha,
        dias: novedades.cantidad,
        pago: novedades.pagoDeVacaciones,
        registradoEn: novedades.creadoEn,
      })
      .from(novedades)
      .where(porPagarEn(planilla))
      .orderBy(asc(novedades.fecha), asc(novedades.id));
    return filas.map(({ id, trabajadorId, fecha, dias, pago, registradoEn }) => ({
      registradoEn,
      novedadId: id,
      trabajadorId,
      primerDia: fecha,
      ultimoDia: sumarDias(fecha, Number(dias) - 1),
      pago: pago as PagoDeVacaciones,
    }));
  }

  async porCompletar(planillaId: string, trabajadorIds: readonly string[]): Promise<GoceRegistrado[]> {
    if (trabajadorIds.length === 0) return [];
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select trabajador_id, novedad_id, primer_dia::text as primer_dia, ultimo_dia::text as ultimo_dia
            from planilla.goces_por_completar(${planillaId}::uuid, ${lista(trabajadorIds, 'uuid')})`,
    );
    return rows.map((fila) => ({
      novedadId: String(fila['novedad_id']),
      trabajadorId: String(fila['trabajador_id']),
      primerDia: String(fila['primer_dia']),
      ultimoDia: String(fila['ultimo_dia']),
      pago: 'con_su_sueldo',
    }));
  }

  async completadosEn(planillaId: string): Promise<GoceRegistrado[]> {
    const filas = await transaccionEnCurso()
      .select({
        id: novedades.id,
        trabajadorId: novedades.trabajadorId,
        fecha: novedades.fecha,
        dias: novedades.cantidad,
      })
      .from(novedades)
      .where(
        and(
          eq(novedades.planillaId, planillaId),
          eq(novedades.estado, 'vigente'),
          eq(novedades.motivoDeAusencia, 'vacaciones'),
          eq(novedades.pagoDeVacaciones, 'con_su_sueldo'),
        ),
      );
    return filas.map(({ id, trabajadorId, fecha, dias }) => ({
      novedadId: id,
      trabajadorId,
      primerDia: fecha,
      ultimoDia: sumarDias(fecha, Number(dias) - 1),
      pago: 'con_su_sueldo',
    }));
  }

  async complementosMedidosEn(planillaId: string): Promise<Map<string, number>> {
    const filas = await transaccionEnCurso()
      .select({ novedadId: lineasDeRecibo.novedadId, base: lineasDeRecibo.base, monto: lineasDeRecibo.monto })
      .from(lineasDeRecibo)
      .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
      .where(and(eq(recibos.planillaId, planillaId), eq(lineasDeRecibo.naturaleza, 'vacaciones_gozadas')));
    return new Map(filas.map(({ novedadId, base, monto }) => [String(novedadId), aCentavos(base ?? monto)]));
  }

  async contarPorPagar({ planillaId, grupoDePagoId, desde, hasta }: PlanillaParaLeer): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select planilla.goces_por_pagar(${grupoDePagoId}::uuid, ${desde}::date, ${hasta}::date, ${planillaId}::uuid) as total`,
    );
    return Number(rows[0]?.['total'] ?? 0);
  }

  async cruces(trabajadorId: string, { desde, hasta }: Periodo): Promise<CruceDelGoce[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select fecha::text as fecha, tipo from planilla.cruces_del_goce(${trabajadorId}::uuid, ${desde}::date, ${hasta}::date)`,
    );
    return rows.map((fila) => ({ fecha: String(fila['fecha']), tipo: String(fila['tipo']) }));
  }

  async finiquitado(trabajadorId: string, fecha: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select planilla.goce_ya_liquidado(${trabajadorId}::uuid, ${fecha}::date) as liquidado`,
    );
    return Boolean(rows[0]?.['liquidado']);
  }
}

const ordinariaDe = (fila: Fila): OrdinariaDelGoce => ({
  numero: Number(fila['numero']),
  estado: fila['estado'] as OrdinariaDelGoce['estado'],
  cubre: Boolean(fila['cubre']),
  descansos: (fila['descansos'] as string[] | null) ?? [],
  semanasDeAsueto: (fila['semanas'] as string[] | null) ?? [],
  salarios: salariosPagadosQueBajan((fila['salarios'] as string[] | null) ?? []),
});

const TODA_LA_HISTORIA: Periodo = { desde: '1900-01-01', hasta: '9999-12-31' };

/** Los goces que se pagan en planilla o pueden pedir complemento, empiezan en su rango y ninguna otra planilla tomó. */
const porPagarEn = ({ planillaId, grupoDePagoId, desde, hasta }: PlanillaParaLeer) =>
  and(
    eq(novedades.estado, 'vigente'),
    eq(novedades.motivoDeAusencia, 'vacaciones'),
    inArray(novedades.pagoDeVacaciones, ['planilla', 'con_su_sueldo']),
    eq(novedades.grupoDePagoId, grupoDePagoId),
    between(novedades.fecha, desde, hasta),
    or(isNull(novedades.planillaId), eq(novedades.planillaId, planillaId)),
  );

/** Los goces registrados de unas personas, de toda la empresa (`planilla.goces_de_las_personas`). */
export async function leerGoces(trabajadorIds: readonly string[], rango = TODA_LA_HISTORIA): Promise<Fila[]> {
  if (trabajadorIds.length === 0) return [];
  const { rows } = await transaccionEnCurso().execute<Fila>(
    sql`select trabajador_id, novedad_id, primer_dia::text as primer_dia, ultimo_dia::text as ultimo_dia,
               dias_habiles::text as dias_habiles, pago
          from planilla.goces_de_las_personas(${lista(trabajadorIds, 'uuid')}, ${rango.desde}::date, ${rango.hasta}::date)`,
  );
  return rows;
}
