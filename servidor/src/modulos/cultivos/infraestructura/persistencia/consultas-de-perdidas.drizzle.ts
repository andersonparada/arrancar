import { and, asc, desc, eq, gte, inArray, sql, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type { FiltrosDePerdidas, ParcelaAfectadaDto, PerdidaDto } from '../../aplicacion/dto/perdida.dto.js';
import type { ConsultasDePerdidas } from '../../aplicacion/puertos/perdidas.js';
import { ciclos } from './ciclos.tablas.js';
import { perdidasDeParcelas } from './perdidas-de-parcelas.tablas.js';
import { perdidas } from './perdidas.tablas.js';

type FilaDePerdida = { perdida: typeof perdidas.$inferSelect; cicloCodigo: string };

function condiciones(filtros: FiltrosDePerdidas): SQL[] {
  const lista: SQL[] = [];
  if (filtros.cicloId) lista.push(eq(perdidas.cicloId, filtros.cicloId));
  if (filtros.localidadId) lista.push(eq(perdidas.localidadId, filtros.localidadId));
  if (filtros.causa) lista.push(eq(perdidas.causa, filtros.causa));
  if (filtros.desde) lista.push(gte(perdidas.fecha, filtros.desde));
  if (filtros.hasta) lista.push(sql`${perdidas.fecha} <= ${filtros.hasta}`);
  if (filtros.incluirAnuladas === false) lista.push(eq(perdidas.estado, 'vigente'));
  return lista;
}

function aDto({ perdida, cicloCodigo }: FilaDePerdida, deParcelas: ParcelaAfectadaDto[]): PerdidaDto {
  const { id, anio, numero, cicloId, localidadId, fecha, causa, detalle, superficieAfectadaM2, porcentaje } = perdida;
  const { monto, soporte, referenciaDelSoporte, estado, fechaDeAnulacion, motivoDeAnulacion } = perdida;
  return {
    ...{ id, anio, numero, cicloId, cicloCodigo, localidadId, fecha, causa, detalle, superficieAfectadaM2 },
    ...{ porcentaje, monto, soporte, referenciaDelSoporte, estado, fechaDeAnulacion, motivoDeAnulacion },
    tieneActa: perdida.archivoId !== null,
    parcelas: deParcelas,
    avisos: [],
  };
}

export class ConsultasDePerdidasDrizzle implements ConsultasDePerdidas {
  async listar(filtros: FiltrosDePerdidas): Promise<PerdidaDto[]> {
    const filas = await this.consultaBase()
      .where(and(...condiciones(filtros)))
      .orderBy(desc(perdidas.fecha), desc(perdidas.anio), desc(perdidas.numero))
      .limit(500);
    return this.conParcelas(filas);
  }

  async obtener(perdidaId: string): Promise<PerdidaDto> {
    const filas = await this.consultaBase().where(eq(perdidas.id, perdidaId));
    const [dto] = await this.conParcelas(filas);
    if (!dto) throw new RecursoNoEncontrado('La pérdida');
    return dto;
  }

  private async conParcelas(filas: FilaDePerdida[]): Promise<PerdidaDto[]> {
    if (filas.length === 0) return [];
    const detalle = await transaccionEnCurso()
      .select({
        perdidaId: perdidasDeParcelas.perdidaId,
        parcelaId: perdidasDeParcelas.parcelaId,
        parcelaCodigo: parcelas.codigo,
        superficieM2: perdidasDeParcelas.superficieM2,
      })
      .from(perdidasDeParcelas)
      .innerJoin(parcelas, eq(parcelas.id, perdidasDeParcelas.parcelaId))
      .where(
        inArray(
          perdidasDeParcelas.perdidaId,
          filas.map((fila) => fila.perdida.id),
        ),
      )
      .orderBy(asc(parcelas.codigo));
    return filas.map((fila) =>
      aDto(
        fila,
        detalle.filter((d) => d.perdidaId === fila.perdida.id).map(({ perdidaId: _perdida, ...parcela }) => parcela),
      ),
    );
  }

  private consultaBase() {
    return transaccionEnCurso()
      .select({ perdida: perdidas, cicloCodigo: ciclos.codigo })
      .from(perdidas)
      .innerJoin(ciclos, eq(perdidas.cicloId, ciclos.id));
  }
}
