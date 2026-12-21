import { and, asc, desc, eq, or, isNull, lt, lte, gte, inArray, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { DescuentoDto, FiltroDeDescuentos } from '../../aplicacion/dto/descuento.dto.js';
import type {
  ConceptoDelDescuento,
  ConsultasDeDescuentos,
  RelacionTerminada,
} from '../../aplicacion/puertos/puertos-de-descuentos.js';
import { NATURALEZA_DE_CLASE, type ClaseDeDescuento } from '../../dominio/datos-de-descuento.js';
import type { UbicacionDeDescuento } from '../../dominio/descuento-programado.js';
import { sumasDeAbonosPorDescuento } from './abonos-de-descuentos.drizzle.js';
import { conceptos } from './conceptos.tablas.js';
import { condiciones } from './condiciones.tablas.js';
import { mapeadorDeDescuento } from './descuento.mapeador.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { planillas } from './planillas.tablas.js';
import { recibos } from './recibos.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

type Fila = typeof descuentosProgramados.$inferSelect;

const SIN_PLANILLA = '00000000-0000-0000-0000-000000000000';

/** Lo descontado en planillas aprobadas por descuento: la función de la base suma todas las planillas de la persona. */
async function descontadoPorDescuento(filas: readonly Fila[]): Promise<Map<string, number>> {
  const personas = [...new Set(filas.map((fila) => fila.trabajadorId))];
  if (personas.length === 0) return new Map();
  const ids = sql.join(
    personas.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  const consulta = sql`select * from planilla.descontado_de_los_descuentos(${SIN_PLANILLA}::uuid, array[${ids}]::uuid[], '1900-01-01'::date, '1900-01-01'::date)`;
  const { rows } = await transaccionEnCurso().execute<{ descuento_id: string; aprobado: string }>(consulta);
  return new Map(rows.map((fila) => [fila.descuento_id, aCentavos(fila.aprobado)]));
}

async function aDtos(filas: readonly Fila[]): Promise<DescuentoDto[]> {
  const descontado = await descontadoPorDescuento(filas);
  const abonos = await sumasDeAbonosPorDescuento(filas.map((fila) => fila.id));
  return filas.map((fila) =>
    mapeadorDeDescuento.aDto(fila, { descontado: descontado.get(fila.id) ?? 0, ...abonos.get(fila.id) }),
  );
}

export class ConsultasDeDescuentosDrizzle implements ConsultasDeDescuentos {
  async listar(filtro: FiltroDeDescuentos): Promise<DescuentoDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(descuentosProgramados)
      .where(
        and(
          filtro.trabajadorId === undefined ? undefined : eq(descuentosProgramados.trabajadorId, filtro.trabajadorId),
          filtro.clase === undefined ? undefined : eq(descuentosProgramados.clase, filtro.clase),
          filtro.estado === undefined ? undefined : eq(descuentosProgramados.estado, filtro.estado),
        ),
      )
      .orderBy(asc(descuentosProgramados.fechaDeInicio), asc(descuentosProgramados.creadoEn));
    return aDtos(filas);
  }

  async obtener(descuentoId: string): Promise<DescuentoDto> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(descuentosProgramados)
      .where(eq(descuentosProgramados.id, descuentoId));
    if (!fila) throw new RecursoNoEncontrado('El descuento');
    const [dto] = await aDtos([fila]);
    return dto!;
  }

  async ubicacionDelTrabajador(trabajadorId: string, fecha: string): Promise<UbicacionDeDescuento | null> {
    const [fila] = await transaccionEnCurso()
      .select({ localidadId: condiciones.localidadId, grupoDePagoId: condiciones.grupoDePagoId })
      .from(condiciones)
      .innerJoin(relacionesLaborales, eq(relacionesLaborales.id, condiciones.relacionId))
      .where(
        and(
          eq(relacionesLaborales.trabajadorId, trabajadorId),
          lte(relacionesLaborales.fechaDeInicio, fecha),
          or(isNull(relacionesLaborales.fechaDeFin), gte(relacionesLaborales.fechaDeFin, fecha)),
          lte(condiciones.vigenteDesde, fecha),
          or(isNull(condiciones.vigenteHasta), gte(condiciones.vigenteHasta, fecha)),
        ),
      )
      .limit(1);
    return fila ?? null;
  }

  async relacionTerminadaAntesDe(trabajadorId: string, fecha: string): Promise<RelacionTerminada | null> {
    const transaccion = transaccionEnCurso();
    const [relacion] = await transaccion
      .select({ id: relacionesLaborales.id, fechaDeFin: relacionesLaborales.fechaDeFin })
      .from(relacionesLaborales)
      .where(and(eq(relacionesLaborales.trabajadorId, trabajadorId), lt(relacionesLaborales.fechaDeFin, fecha)))
      .orderBy(desc(relacionesLaborales.fechaDeFin))
      .limit(1);
    if (relacion === undefined || relacion.fechaDeFin === null) return null;
    const fin = relacion.fechaDeFin;
    const [condicion] = await transaccion
      .select({ localidadId: condiciones.localidadId, grupoDePagoId: condiciones.grupoDePagoId })
      .from(condiciones)
      .where(
        and(
          eq(condiciones.relacionId, relacion.id),
          lte(condiciones.vigenteDesde, fin),
          or(isNull(condiciones.vigenteHasta), gte(condiciones.vigenteHasta, fin)),
        ),
      )
      .limit(1);
    if (condicion === undefined) return null;
    return { fechaDeFin: fin, ubicacion: condicion, finiquito: await this.estadoDelFiniquito(relacion.id) };
  }

  /** Cómo va el finiquito vigente de la relación: sin aprobar, aprobado sin pagar o ya pagado (o sin nada que pagar). */
  private async estadoDelFiniquito(relacionId: string): Promise<RelacionTerminada['finiquito']> {
    const filas = await transaccionEnCurso()
      .select({ estadoDePago: recibos.estadoDePago })
      .from(recibos)
      .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
      .where(
        and(
          eq(recibos.relacionId, relacionId),
          eq(recibos.vigente, true),
          eq(planillas.tipo, 'finiquito'),
          inArray(planillas.estado, ['aprobada', 'pagada']),
        ),
      );
    if (filas.length === 0) return 'sin_pagar';
    return filas.some(({ estadoDePago }) => estadoDePago !== 'pendiente') ? 'pagado' : 'aprobado_sin_pagar';
  }

  async nombreDelTrabajador(trabajadorId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: terceros.nombreMostrar })
      .from(trabajadores)
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(eq(trabajadores.id, trabajadorId));
    return fila?.nombre ?? null;
  }

  async terceroDelTrabajador(trabajadorId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ terceroId: trabajadores.terceroId })
      .from(trabajadores)
      .where(eq(trabajadores.id, trabajadorId));
    return fila?.terceroId ?? null;
  }

  async concepto(conceptoId: string): Promise<ConceptoDelDescuento | null> {
    const [fila] = await transaccionEnCurso()
      .select({ tipo: conceptos.tipo, naturaleza: conceptos.naturaleza, activo: conceptos.activo })
      .from(conceptos)
      .where(eq(conceptos.id, conceptoId));
    return fila ?? null;
  }

  async conceptoDeLaClase(clase: ClaseDeDescuento): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: conceptos.id })
      .from(conceptos)
      .where(and(eq(conceptos.naturaleza, NATURALEZA_DE_CLASE[clase]), eq(conceptos.activo, true)))
      .orderBy(sql`(${conceptos.claveDeSistema} is null)`, asc(conceptos.ordenEnRecibo))
      .limit(1);
    return fila?.id ?? null;
  }

  async terceroExiste(terceroId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: terceros.id })
      .from(terceros)
      .where(eq(terceros.id, terceroId));
    return fila !== undefined;
  }

  async tieneAplicaciones(descuentoId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ aplicado: boolean }>(
      sql`select planilla.descuento_aplicado(${descuentoId}::uuid) as aplicado`,
    );
    return rows[0]?.aplicado === true;
  }

  async delMovimiento(movimientoId: string): Promise<{ id: string; estado: string }[]> {
    const { rows } = await transaccionEnCurso().execute<{ id: string; estado: string }>(
      sql`select * from planilla.descuentos_del_movimiento(${movimientoId}::uuid)`,
    );
    return rows;
  }
}
