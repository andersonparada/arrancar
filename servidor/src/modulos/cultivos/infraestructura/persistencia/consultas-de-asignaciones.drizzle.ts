import { and, desc, eq, gte, isNull, lte, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AsignacionDto, FiltrosDeAsignaciones } from '../../aplicacion/dto/asignacion.dto.js';
import type { ConsultasDeAsignaciones } from '../../aplicacion/puertos/asignaciones.js';
import { asignaciones } from './asignaciones.tablas.js';
import { ciclos } from './ciclos.tablas.js';
import { rubros } from './rubros.tablas.js';

type FilaConNombres = {
  asignacion: typeof asignaciones.$inferSelect;
  cicloCodigo: string | null;
  rubroNombre: string;
};

function condiciones(filtros: FiltrosDeAsignaciones): SQL[] {
  const lista: SQL[] = [];
  if (filtros.cicloId) lista.push(eq(asignaciones.cicloId, filtros.cicloId));
  if (filtros.localidadId) lista.push(eq(asignaciones.localidadId, filtros.localidadId));
  if (filtros.soloBolsa) lista.push(isNull(asignaciones.cicloId));
  if (filtros.desde) lista.push(gte(asignaciones.fecha, filtros.desde));
  if (filtros.hasta) lista.push(lte(asignaciones.fecha, filtros.hasta));
  if (filtros.incluirAnuladas === false) lista.push(eq(asignaciones.estado, 'vigente'));
  return lista;
}

/** El origen de la asignación: de qué línea o movimiento viene y con qué concepto. */
function origenDe(a: typeof asignaciones.$inferSelect) {
  return {
    origen: a.origen,
    lineaDeDocumentoId: a.lineaDeDocumentoId,
    documentoDeCompraId: a.documentoDeCompraId,
    movimientoBancarioId: a.movimientoBancarioId,
    conceptoDeGastoId: a.conceptoDeGastoId,
    conceptoBancarioId: a.conceptoBancarioId,
    contratoId: a.contratoId,
    mes: a.mes,
    cantidad: a.cantidad,
    articuloId: a.articuloId,
    valorUnitario: a.valorUnitario,
    formaDeRenta: a.formaDeRenta,
    periodicidad: a.periodicidad,
    porcentajeDeCosecha: a.porcentajeDeCosecha,
    unidad: a.unidad,
  };
}

function aDto({ asignacion: a, cicloCodigo, rubroNombre }: FilaConNombres): AsignacionDto {
  return {
    id: a.id,
    anio: a.anio,
    numero: a.numero,
    fecha: a.fecha,
    fechaDelOrigen: a.fechaDelOrigen,
    localidadId: a.localidadId,
    cicloId: a.cicloId,
    cicloCodigo,
    rubroId: a.rubroId,
    rubroNombre,
    ...origenDe(a),
    monto: a.monto,
    observaciones: a.observaciones,
    estado: a.estado,
    fechaDeAnulacion: a.fechaDeAnulacion,
    motivoDeAnulacion: a.motivoDeAnulacion,
    avisos: [],
  };
}

function consulta() {
  return transaccionEnCurso()
    .select({ asignacion: asignaciones, cicloCodigo: ciclos.codigo, rubroNombre: rubros.nombre })
    .from(asignaciones)
    .leftJoin(ciclos, eq(asignaciones.cicloId, ciclos.id))
    .innerJoin(rubros, eq(asignaciones.rubroId, rubros.id));
}

/** Las asignaciones con el código del ciclo y el nombre del rubro; la RLS limita empresa y localidad. */
export class ConsultasDeAsignacionesDrizzle implements ConsultasDeAsignaciones {
  async listar(filtros: FiltrosDeAsignaciones): Promise<AsignacionDto[]> {
    const filas = await consulta()
      .where(and(...condiciones(filtros)))
      .orderBy(desc(asignaciones.fecha), desc(asignaciones.anio), desc(asignaciones.numero));
    return filas.map(aDto);
  }

  async obtener(asignacionId: string): Promise<AsignacionDto> {
    const [fila] = await consulta().where(eq(asignaciones.id, asignacionId));
    if (!fila) throw new RecursoNoEncontrado('La asignación');
    return aDto(fila);
  }
}
