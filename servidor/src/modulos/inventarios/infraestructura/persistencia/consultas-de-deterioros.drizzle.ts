import { and, desc, eq, gte, lte, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DeterioroDto, FiltrosDeDeterioros } from '../../aplicacion/dto/deterioro.dto.js';
import type { ConsultasDeDeterioros } from '../../aplicacion/puertos/repositorio-de-deterioros.js';
import { articulos } from './articulos.tablas.js';
import { deterioros } from './deterioros.tablas.js';

const LIMITE_DE_LISTA = 500;

function condiciones(filtros: FiltrosDeDeterioros): SQL[] {
  const lista: SQL[] = [];
  if (filtros.articuloId) lista.push(eq(deterioros.articuloId, filtros.articuloId));
  if (filtros.estado) lista.push(eq(deterioros.estado, filtros.estado));
  if (filtros.desde) lista.push(gte(deterioros.fecha, filtros.desde));
  if (filtros.hasta) lista.push(lte(deterioros.fecha, filtros.hasta));
  return lista;
}

const filas = () =>
  transaccionEnCurso()
    .select({ deterioro: deterioros, articuloCodigo: articulos.codigo, articuloNombre: articulos.nombre })
    .from(deterioros)
    .innerJoin(articulos, eq(articulos.id, deterioros.articuloId));

type Fila = Awaited<ReturnType<typeof filas>>[number];

function aDto({ deterioro, articuloCodigo, articuloNombre }: Fila): DeterioroDto {
  return {
    id: deterioro.id,
    numero: deterioro.numero,
    fecha: deterioro.fecha,
    articuloId: deterioro.articuloId,
    articuloCodigo,
    articuloNombre,
    clase: deterioro.clase,
    monto: deterioro.monto,
    cantidadEvaluada: deterioro.cantidadEvaluada,
    valorNetoRealizableUnitario: deterioro.valorNetoRealizableUnitario,
    motivo: deterioro.motivo,
    estado: deterioro.estado,
    anuladoEn: deterioro.anuladoEn?.toISOString() ?? null,
    motivoDeAnulacion: deterioro.motivoDeAnulacion,
  };
}

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class ConsultasDeDeteriorosDrizzle implements ConsultasDeDeterioros {
  async listar(filtros: FiltrosDeDeterioros): Promise<DeterioroDto[]> {
    const lista = await filas()
      .where(and(...condiciones(filtros)))
      .orderBy(desc(deterioros.fecha), desc(deterioros.numero))
      .limit(LIMITE_DE_LISTA);
    return lista.map(aDto);
  }

  async obtener(id: string): Promise<DeterioroDto> {
    const [fila] = await filas().where(eq(deterioros.id, id));
    if (!fila) throw new RecursoNoEncontrado('El deterioro');
    return aDto(fila);
  }
}
