import { and, asc, between, eq, isNull, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type {
  ConsultasDeGoces,
  ConsultasDeGocesDelCalculo,
  CruceDelGoce,
  GoceRegistrado,
  OrdinariaDelGoce,
} from '../../aplicacion/puertos/puertos-de-vacaciones.js';
import type { FormaDeSalario } from '../../dominio/calculo/rebaja-por-goce.js';
import type { FormaDeCalculo } from '../../dominio/datos-de-concepto.js';
import type { PagoDeVacaciones } from '../../dominio/datos-de-novedad.js';
import { sumarDias, type Periodo } from '../../dominio/periodos-de-planilla.js';
import type { SalarioDeLaCondicion } from '../../dominio/vacaciones/reglas-del-goce.js';
import { bloquearPersonas } from './bloquear-personas.js';
import { novedades } from './novedades.tablas.js';
import { salariosDeLasCondiciones } from './salarios-de-la-condicion.drizzle.js';
import { lista, type Fila } from './pendientes-para-finiquito.js';

export class ConsultasDeGocesDrizzle implements ConsultasDeGoces, ConsultasDeGocesDelCalculo {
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

  async queSalto(novedadId: string): Promise<number | null> {
    const { rows } = await transaccionEnCurso().execute<Fila>(
      sql`select planilla.ordinaria_que_salto_el_goce(${novedadId}::uuid) as numero`,
    );
    const numero = rows[0]?.['numero'];
    return numero === null || numero === undefined ? null : Number(numero);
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

  async porPagar(planilla: PlanillaParaLeer): Promise<GoceRegistrado[]> {
    const filas = await transaccionEnCurso()
      .select({
        id: novedades.id,
        trabajadorId: novedades.trabajadorId,
        fecha: novedades.fecha,
        dias: novedades.cantidad,
      })
      .from(novedades)
      .where(porPagarEn(planilla))
      .orderBy(asc(novedades.fecha), asc(novedades.id));
    return filas.map(({ id, trabajadorId, fecha, dias }) => ({
      novedadId: id,
      trabajadorId,
      primerDia: fecha,
      ultimoDia: sumarDias(fecha, Number(dias) - 1),
      pago: 'planilla',
    }));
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
  salarios: ((fila['salarios'] as string[] | null) ?? []).map(salarioPagado),
});

/**
 * De la base llega «forma:proporcional»; quién baja con los días lo dice `rebajaPorGoce`. Una línea de la condición por
 * día, hora o unidad trae cantidad fija: la del sueldo por sus días ya la detiene `goce_en_sueldo_pagado`.
 */
function salarioPagado(texto: string): FormaDeSalario {
  const [formaDeCalculo, proporcional] = texto.split(':');
  return { formaDeCalculo: formaDeCalculo as FormaDeCalculo, proporcional: proporcional === 'true', conCantidad: true };
}

const TODA_LA_HISTORIA: Periodo = { desde: '1900-01-01', hasta: '9999-12-31' };

/** Los goces que se pagan en planilla, empiezan en su rango y ninguna otra planilla tomó. */
const porPagarEn = ({ planillaId, grupoDePagoId, desde, hasta }: PlanillaParaLeer) =>
  and(
    eq(novedades.estado, 'vigente'),
    eq(novedades.motivoDeAusencia, 'vacaciones'),
    eq(novedades.pagoDeVacaciones, 'planilla'),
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
