import { and, asc, eq, getTableColumns, isNotNull, isNull, lt, lte, max, notInArray, or, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { CuotaDeLaListaDto, CuotaDeRentaDto, FiltrosDeCuotas } from '../../aplicacion/dto/cuota.dto.js';
import type { CalendarioPorExtender, ConsultasCuotas } from '../../aplicacion/puertos/cuotas.js';
import type { FormaDeRenta } from '../../dominio/datos-de-contrato.js';
import { contratos } from './contratos.tablas.js';
import { mapeadorDeCuota } from './cuota-de-renta.mapeador.js';
import { cuotasDeRenta } from './cuotas-de-renta.tablas.js';

function condicionesDe(filtros: FiltrosDeCuotas) {
  return [
    filtros.contratoId ? eq(cuotasDeRenta.contratoId, filtros.contratoId) : undefined,
    filtros.localidadId ? eq(contratos.localidadId, filtros.localidadId) : undefined,
    filtros.lado ? eq(contratos.lado, filtros.lado) : undefined,
    filtros.estado ? eq(cuotasDeRenta.estado, filtros.estado) : undefined,
    filtros.venceAntesDe ? lte(cuotasDeRenta.vencimiento, filtros.venceAntesDe) : undefined,
  ];
}

type FilaDeLista = {
  cuota: typeof cuotasDeRenta.$inferSelect;
  contrato: typeof contratos.$inferSelect;
  localidad: string;
};

function aDtoDeLista({ cuota, contrato, localidad }: FilaDeLista): CuotaDeLaListaDto {
  return {
    ...mapeadorDeCuota.aDto(cuota),
    contratoNumero: contrato.numero,
    contratoAnio: contrato.anioDeNumero,
    contraparte: contrato.contraparte,
    lado: contrato.lado,
    clase: contrato.clase,
    localidadId: contrato.localidadId,
    localidadNombre: localidad,
    // Solo un contrato con renta tiene cuotas.
    formaDeRenta: contrato.formaDeRenta as FormaDeRenta,
    moneda: contrato.moneda,
    unidadDeEspecie: contrato.unidadDeEspecie,
    porcentajeDeCosecha: contrato.porcentajeDeCosecha,
    producto: contrato.producto,
  };
}

/** Las cuotas solo se leen unidas a su contrato, que lleva el alcance por localidad: los montos no se escapan. */
export class ConsultasCuotasDrizzle implements ConsultasCuotas {
  async delContrato(contratoId: string): Promise<CuotaDeRentaDto[]> {
    const filas = await transaccionEnCurso()
      .select(getTableColumns(cuotasDeRenta))
      .from(cuotasDeRenta)
      .innerJoin(contratos, eq(contratos.id, cuotasDeRenta.contratoId))
      .where(eq(cuotasDeRenta.contratoId, contratoId))
      .orderBy(asc(cuotasDeRenta.numero));
    return filas.map((fila) => mapeadorDeCuota.aDto(fila));
  }

  async listar(filtros: FiltrosDeCuotas): Promise<CuotaDeLaListaDto[]> {
    const filas = await transaccionEnCurso()
      .select({
        cuota: getTableColumns(cuotasDeRenta),
        contrato: getTableColumns(contratos),
        localidad: localidades.nombre,
      })
      .from(cuotasDeRenta)
      .innerJoin(contratos, eq(contratos.id, cuotasDeRenta.contratoId))
      .innerJoin(localidades, eq(localidades.id, contratos.localidadId))
      .where(and(...condicionesDe(filtros)))
      .orderBy(asc(cuotasDeRenta.vencimiento), asc(contratos.numero), asc(cuotasDeRenta.numero));
    return filas.map(aDtoDeLista);
  }

  async obtener(cuotaId: string): Promise<CuotaDeRentaDto> {
    const [fila] = await transaccionEnCurso()
      .select(getTableColumns(cuotasDeRenta))
      .from(cuotasDeRenta)
      .innerJoin(contratos, eq(contratos.id, cuotasDeRenta.contratoId))
      .where(eq(cuotasDeRenta.id, cuotaId));
    if (!fila) throw new RecursoNoEncontrado('La cuota');
    return mapeadorDeCuota.aDto(fila);
  }

  async conteoDelContrato(contratoId: string, hoy: string): Promise<{ documentadas: number; vencidas: number }> {
    const [fila] = await transaccionEnCurso()
      .select({
        documentadas: sql<number>`count(*) filter (where ${cuotasDeRenta.estado} = 'documentada')::int`,
        vencidas: sql<number>`count(*) filter (where ${cuotasDeRenta.estado} = 'pendiente' and ${cuotasDeRenta.vencimiento} < ${hoy})::int`,
      })
      .from(cuotasDeRenta)
      .where(eq(cuotasDeRenta.contratoId, contratoId));
    return { documentadas: fila?.documentadas ?? 0, vencidas: fila?.vencidas ?? 0 };
  }

  async calendariosPorExtender(limite: string): Promise<CalendarioPorExtender[]> {
    return transaccionEnCurso()
      .select({ contratoId: contratos.id })
      .from(contratos)
      .innerJoin(cuotasDeRenta, eq(cuotasDeRenta.contratoId, contratos.id))
      .where(
        and(
          eq(contratos.estado, 'vigente'),
          isNotNull(contratos.formaDeRenta),
          notInArray(contratos.periodicidad, ['por_cosecha', 'unica']),
          or(isNull(contratos.fechaDeFin), eq(contratos.prorrogaAutomatica, true)),
        ),
      )
      .groupBy(contratos.id)
      .having(lt(max(cuotasDeRenta.periodoHasta), limite));
  }
}
