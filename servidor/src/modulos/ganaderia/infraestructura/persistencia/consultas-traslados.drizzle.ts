import { areteONombre } from './arete-o-nombre.js';
import { and, asc, desc, eq, gte, lte, or } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type {
  AnimalDelTrasladoDto,
  FichaDeTrasladoDto,
  FiltroDeTraslados,
  TrasladoDto,
} from '../../aplicacion/dto/traslado.dto.js';
import type { ConsultasTraslados } from '../../aplicacion/puertos/consultas-traslados.js';
import { animales } from './animales.tablas.js';
import { ubicaciones } from './historiales-de-animales.tablas.js';
import { lotes } from './lotes.tablas.js';
import { traslados } from './traslados.tablas.js';

const origen = alias(localidades, 'origen');
const destino = alias(localidades, 'destino');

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
    return { ...aDto(fila), animales: await this.animalesDe(trasladoId) };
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
