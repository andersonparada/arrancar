import { solicitudesPendientes } from './solicitudes-pendientes.drizzle.js';
import { documentosRepetidos } from './documentos-repetidos.drizzle.js';
import { and, asc, eq, inArray, or, isNull, lte, gte, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { DescuentoDto, FiltroDeDescuentos } from '../../aplicacion/dto/descuento.dto.js';
import type {
  CasoDelFiniquito,
  ConceptoDelDescuento,
  ConceptoElegible,
  ConsultasDeDescuentos,
  OrdenAnteLosFiniquitos,
  RelacionAnteElEmbargo,
} from '../../aplicacion/puertos/puertos-de-descuentos.js';
import { NATURALEZA_DE_CLASE, type ClaseDeDescuento } from '../../dominio/datos-de-descuento.js';
import type { UbicacionDeDescuento } from '../../dominio/descuento-programado.js';
import { RepositorioDeOrdenesDrizzle } from './repositorio-de-ordenes.drizzle.js';
import { sumasDeAbonosPorDescuento } from './abonos-de-descuentos.drizzle.js';
import { diasDeRegistroDeLaEntrega, publicoSuSalida } from './correccion-de-anticipos.drizzle.js';
import { aplicados, condonados, entregasVigentes, seDevuelvenConElFiniquito } from './anexos-de-descuentos.drizzle.js';
import { conceptos } from './conceptos.tablas.js';
import { mapeadorDeDescuento } from './descuento.mapeador.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';
import { beneficiarioAcreditadoDe } from './beneficiario-acreditado.drizzle.js';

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

/** El beneficiario por su nombre; `null` sin él o si no se encontró. */
function beneficiarioDe({ beneficiarioTerceroId: id }: Fila, nombres: ReadonlyMap<string, string>) {
  const nombre = id ? nombres.get(id) : undefined;
  return id && nombre ? { id, nombre } : null;
}

/** El nombre de cada beneficiario, de Terceros. */
async function nombresDeBeneficiarios(filas: readonly Fila[]): Promise<Map<string, string>> {
  const ids = filas.flatMap((fila) => (fila.beneficiarioTerceroId ? [fila.beneficiarioTerceroId] : []));
  if (ids.length === 0) return new Map();
  const encontrados = await transaccionEnCurso()
    .select({ id: terceros.id, nombre: terceros.nombreMostrar })
    .from(terceros)
    .where(inArray(terceros.id, [...new Set(ids)]));
  return new Map(encontrados.map(({ id, nombre }) => [id, nombre]));
}

async function aDtos(filas: readonly Fila[]): Promise<DescuentoDto[]> {
  const descontado = await descontadoPorDescuento(filas);
  const ids = filas.map((fila) => fila.id);
  const abonos = await sumasDeAbonosPorDescuento(ids);
  const entregas = await entregasVigentes(ids);
  const nombres = await nombresDeBeneficiarios(filas);
  const dias = await diasDeRegistroDeLaEntrega(filas);
  const conCondonacion = await condonados(ids);
  const conAplicaciones = await aplicados(ids);
  const ordenes = await new RepositorioDeOrdenesDrizzle().deDescuentos(ids);
  return filas.map((fila) => {
    const entrega = entregas.get(fila.id);
    return {
      ...mapeadorDeDescuento.aDto(fila, { descontado: descontado.get(fila.id) ?? 0, ...abonos.get(fila.id) }),
      entregadoPor: entrega?.entregadoPor ?? null,
      entregaPendiente: entrega !== undefined && entrega.entregadoPor === null,
      beneficiario: beneficiarioDe(fila, nombres),
      diaDeRegistroDeLaEntrega: dias.get(fila.id) ?? null,
      condonado: conCondonacion.has(fila.id),
      orden: ordenes.get(fila.id) ?? null,
      aplicado: conAplicaciones.has(fila.id),
    };
  });
}

export class ConsultasDeDescuentosDrizzle implements ConsultasDeDescuentos {
  documentosRepetidos = documentosRepetidos;
  solicitudesPendientes = solicitudesPendientes;
  publicoSuSalida = publicoSuSalida;
  seDevuelvenConElFiniquito = seDevuelvenConElFiniquito;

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

  async ubicacionDeLaFicha(trabajadorId: string): Promise<UbicacionDeDescuento | null> {
    const [fila] = await transaccionEnCurso()
      .select({ localidadId: trabajadores.localidadId, grupoDePagoId: trabajadores.grupoDePagoId })
      .from(trabajadores)
      .where(eq(trabajadores.id, trabajadorId))
      .for('share');
    return fila?.grupoDePagoId ? { localidadId: fila.localidadId, grupoDePagoId: fila.grupoDePagoId } : null;
  }

  async tieneRelacionEn(trabajadorId: string, fecha: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: relacionesLaborales.id })
      .from(relacionesLaborales)
      .where(
        and(
          eq(relacionesLaborales.trabajadorId, trabajadorId),
          lte(relacionesLaborales.fechaDeInicio, fecha),
          or(isNull(relacionesLaborales.fechaDeFin), gte(relacionesLaborales.fechaDeFin, fecha)),
        ),
      )
      .limit(1);
    return fila !== undefined;
  }

  async finiquitosAnteElEmbargo(orden: OrdenAnteLosFiniquitos): Promise<RelacionAnteElEmbargo[]> {
    const { trabajadorId, fechaDeNotificacion, fechaDeInicio, hoy, descuentoId } = orden;
    const { rows } = await transaccionEnCurso().execute<{ fecha_de_fin: string | null; caso: CasoDelFiniquito }>(
      sql`select fecha_de_fin::text, caso from planilla.finiquitos_ante_el_embargo(${trabajadorId}::uuid,
        ${fechaDeNotificacion}::date, ${fechaDeInicio}::date, ${hoy}::date, ${descuentoId}::uuid)`,
    );
    return rows.map((fila) => ({ fechaDeFin: fila.fecha_de_fin, caso: fila.caso }));
  }

  beneficiarioAcreditado = beneficiarioAcreditadoDe;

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

  async conceptosElegibles(): Promise<ConceptoElegible[]> {
    const naturalezas = Object.entries(NATURALEZA_DE_CLASE) as [ClaseDeDescuento, string][];
    const filas = await transaccionEnCurso()
      .select({ id: conceptos.id, nombre: conceptos.nombre, naturaleza: conceptos.naturaleza })
      .from(conceptos)
      .where(and(eq(conceptos.tipo, 'descuento'), eq(conceptos.activo, true)))
      .orderBy(asc(conceptos.ordenEnRecibo), asc(conceptos.nombre));
    return filas.flatMap(({ id, nombre, naturaleza }) =>
      naturalezas.filter(([, deLaClase]) => deLaClase === naturaleza).map(([clase]) => ({ id, nombre, clase })),
    );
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
