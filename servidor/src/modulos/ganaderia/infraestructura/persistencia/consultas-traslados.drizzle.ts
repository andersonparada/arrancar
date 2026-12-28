import { areteONombre } from './arete-o-nombre.js';
import { and, asc, desc, eq, gte, lte, or, sql, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type {
  AnimalDelTrasladoDto,
  CabezasDelTrasladoDto,
  FichaDeTrasladoDto,
  FiltroDeTraslados,
  TrasladoDto,
} from '../../aplicacion/dto/traslado.dto.js';
import type { ConsultasTraslados } from '../../aplicacion/puertos/consultas-traslados.js';
import { animales } from './animales.tablas.js';
import { ubicaciones } from './historiales-de-animales.tablas.js';
import { lotes } from './lotes.tablas.js';
import { movimientosDeLote } from './movimientos-de-lote.tablas.js';
import { traslados } from './traslados.tablas.js';

const origen = alias(localidades, 'origen');
const destino = alias(localidades, 'destino');

/**
 * Si el traslado sacó de su finca a un lote completo que tiene una instalación o que dejó una al viajar (queda en su
 * auditoría). Una parte de las cabezas no mueve al lote: entran a otro.
 */
function loteConInstalacion(): SQL<boolean> {
  return sql<boolean>`(${traslados.clase} = 'entre_fincas' and (
    exists (
      select 1 from core.auditoria a
      where a.recurso = 'ganaderia.traslados' and a.registro_id = ${traslados.id}::text and a.accion = 'quitar'
    ) or (${lotes.instalacionId} is not null and not exists (
      select 1 from ganaderia.movimientos_de_lote m
      where m.traslado_id = ${traslados.id} and m.tipo = 'traslado_entrada' and m.lote_id <> ${traslados.loteId}
    ))
  ))`;
}

/** Lo que ve la lista; con una sola punta visible, el nombre de la otra queda nulo (los joins no pierden la fila). */
const columnas = {
  id: traslados.id,
  numero: traslados.numero,
  anioDeNumero: traslados.anioDeNumero,
  fecha: traslados.fecha,
  localidadDeOrigenId: traslados.localidadDeOrigenId,
  localidadDeOrigenNombre: origen.nombre,
  localidadDeDestinoId: traslados.localidadDeDestinoId,
  localidadDeDestinoNombre: destino.nombre,
  parcelaDeDestinoId: traslados.parcelaDeDestinoId,
  parcelaDeDestinoNombre: parcelas.nombre,
  loteId: traslados.loteId,
  loteNombre: lotes.nombre,
  clase: traslados.clase,
  guiaDeMovilizacion: traslados.guiaDeMovilizacion,
  fechaDeLaGuia: traslados.fechaDeLaGuia,
  transportista: traslados.transportista,
  placa: traslados.placa,
  cabezas: traslados.cabezas,
  estado: traslados.estado,
  anuladoEn: traslados.anuladoEn,
  motivoDeAnulacion: traslados.motivoDeAnulacion,
  observaciones: traslados.observaciones,
  conInstalacion: loteConInstalacion(),
};

type Fila = Omit<TrasladoDto, 'anuladoEn'> & { anuladoEn: Date | null };

const aDto = ({ anuladoEn, ...resto }: Fila): TrasladoDto => ({
  ...resto,
  anuladoEn: anuladoEn?.toISOString() ?? null,
});

export class ConsultasTrasladosDrizzle implements ConsultasTraslados {
  async listar(filtro: FiltroDeTraslados): Promise<TrasladoDto[]> {
    const { localidadId, estado, desde, hasta, limite } = filtro;
    const consulta = this.consulta()
      .where(
        and(
          localidadId
            ? or(eq(traslados.localidadDeOrigenId, localidadId), eq(traslados.localidadDeDestinoId, localidadId))
            : undefined,
          estado ? eq(traslados.estado, estado) : undefined,
          desde ? gte(traslados.fecha, desde) : undefined,
          hasta ? lte(traslados.fecha, hasta) : undefined,
        ),
      )
      .orderBy(desc(traslados.fecha), desc(traslados.anioDeNumero), desc(traslados.numero))
      .$dynamic();
    return (await (limite === undefined ? consulta : consulta.limit(limite))).map(aDto);
  }

  async ficha(trasladoId: string): Promise<FichaDeTrasladoDto> {
    const [fila] = await this.consulta().where(eq(traslados.id, trasladoId));
    if (!fila) throw new RecursoNoEncontrado('El traslado');
    const [deAnimales, cabezasDeLote] = [await this.animalesDe(trasladoId), await this.cabezasDe(trasladoId)];
    return { ...aDto(fila), animales: deAnimales, cabezasDeLote };
  }

  /** Con las anuladas: la ficha de un traslado anulado sigue diciendo qué llevaba. */
  private cabezasDe(trasladoId: string): Promise<CabezasDelTrasladoDto[]> {
    const entrada = alias(movimientosDeLote, 'entrada');
    return transaccionEnCurso()
      .select({
        loteId: movimientosDeLote.loteId,
        loteDeDestinoId: entrada.loteId,
        categoria: movimientosDeLote.categoria,
        cabezas: movimientosDeLote.cabezas,
      })
      .from(movimientosDeLote)
      .innerJoin(entrada, and(eq(entrada.parId, movimientosDeLote.parId), eq(entrada.tipo, 'traslado_entrada')))
      .where(and(eq(movimientosDeLote.trasladoId, trasladoId), eq(movimientosDeLote.tipo, 'traslado_salida')))
      .orderBy(asc(movimientosDeLote.renglon));
  }

  private animalesDe(trasladoId: string): Promise<AnimalDelTrasladoDto[]> {
    return transaccionEnCurso()
      .select({ id: animales.id, arete: areteONombre(animales), categoria: animales.categoria })
      .from(ubicaciones)
      .innerJoin(animales, eq(animales.id, ubicaciones.animalId))
      .where(eq(ubicaciones.trasladoId, trasladoId))
      .orderBy(asc(animales.arete), asc(animales.id));
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(traslados)
      .leftJoin(origen, eq(origen.id, traslados.localidadDeOrigenId))
      .leftJoin(destino, eq(destino.id, traslados.localidadDeDestinoId))
      .leftJoin(parcelas, eq(parcelas.id, traslados.parcelaDeDestinoId))
      .leftJoin(lotes, eq(lotes.id, traslados.loteId));
  }
}
