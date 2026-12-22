import { and, asc, desc, eq, gte, inArray, sql, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import type { CosechaDto, FiltrosDeCosechas, RenglonDeCosechaDto } from '../../aplicacion/dto/cosecha.dto.js';
import type { ConsultasDeCosechas } from '../../aplicacion/puertos/cosechas.js';
import { ciclos } from './ciclos.tablas.js';
import { cosechas } from './cosechas.tablas.js';
import { renglonesDeCosecha } from './renglones-de-cosecha.tablas.js';

type FilaDeCosecha = {
  cosecha: typeof cosechas.$inferSelect;
  cicloCodigo: string;
  bodegaNombre: string;
};

type FilaDeRenglon = {
  renglon: typeof renglonesDeCosecha.$inferSelect;
  articuloCodigo: string;
  articuloNombre: string;
};

function condiciones(filtros: FiltrosDeCosechas): SQL[] {
  const lista: SQL[] = [];
  if (filtros.cicloId) lista.push(eq(cosechas.cicloId, filtros.cicloId));
  if (filtros.localidadId) lista.push(eq(cosechas.localidadId, filtros.localidadId));
  if (filtros.bodegaId) lista.push(eq(cosechas.bodegaId, filtros.bodegaId));
  if (filtros.desde) lista.push(gte(cosechas.fecha, filtros.desde));
  if (filtros.hasta) lista.push(sql`${cosechas.fecha} <= ${filtros.hasta}`);
  if (filtros.incluirAnuladas === false) lista.push(eq(cosechas.estado, 'vigente'));
  if (filtros.articuloId) {
    const conElProducto = sql`exists (select 1 from ${renglonesDeCosecha} r where r.cosecha_id = ${cosechas.id} and r.articulo_id = ${filtros.articuloId})`;
    lista.push(conElProducto);
  }
  return lista;
}

function renglonADto({ renglon, articuloCodigo, articuloNombre }: FilaDeRenglon): RenglonDeCosechaDto {
  const { id, articuloId, papel, precioDeReferencia, cuentaEnProduccion, loteId, cantidad, calidad } = renglon;
  const { costoUnitarioProvisional, costo, movimientoId, metodoDeMedicion, volumenM3, densidadTM3 } = renglon;
  const { mermaNormalPct, cantidadBruta, humedadPct, boletaDeBascula } = renglon;
  return {
    ...{ id, articuloId, articuloCodigo, articuloNombre, papel, precioDeReferencia, cuentaEnProduccion, loteId },
    ...{ cantidad, calidad, costoUnitarioProvisional, costo, movimientoId, metodoDeMedicion },
    ...{ volumenM3, densidadTM3, mermaNormalPct, cantidadBruta, humedadPct, boletaDeBascula },
  };
}

function aDto({ cosecha, ...nombres }: FilaDeCosecha, renglones: FilaDeRenglon[]): CosechaDto {
  const { id, anio, numero, cicloId, localidadId, parcelaId, fecha, bodegaId, documentoDeInventarioId } = cosecha;
  const { costoTotal, valuacion, avisoDeCarencia, observaciones, estado, recibidaTrasCierre } = cosecha;
  return {
    ...{ id, anio, numero, cicloId, localidadId, parcelaId, fecha, bodegaId, documentoDeInventarioId },
    ...{ costoTotal, valuacion, avisoDeCarencia, observaciones, estado, recibidaTrasCierre },
    ...nombres,
    fechaDeAnulacion: cosecha.fechaDeAnulacion,
    motivoDeAnulacion: cosecha.motivoDeAnulacion,
    renglones: renglones.map(renglonADto),
    avisos: [],
  };
}

export class ConsultasDeCosechasDrizzle implements ConsultasDeCosechas {
  async listar(filtros: FiltrosDeCosechas): Promise<CosechaDto[]> {
    const filas = await this.consultaBase()
      .where(and(...condiciones(filtros)))
      .orderBy(desc(cosechas.fecha), desc(cosechas.anio), desc(cosechas.numero))
      .limit(500);
    return this.conRenglones(filas);
  }

  async obtener(cosechaId: string): Promise<CosechaDto> {
    const filas = await this.consultaBase().where(eq(cosechas.id, cosechaId));
    const [dto] = await this.conRenglones(filas);
    if (!dto) throw new RecursoNoEncontrado('La cosecha');
    return dto;
  }

  private async conRenglones(filas: FilaDeCosecha[]): Promise<CosechaDto[]> {
    if (filas.length === 0) return [];
    const detalle = await transaccionEnCurso()
      .select({ renglon: renglonesDeCosecha, articuloCodigo: articulos.codigo, articuloNombre: articulos.nombre })
      .from(renglonesDeCosecha)
      .innerJoin(articulos, eq(renglonesDeCosecha.articuloId, articulos.id))
      .where(
        inArray(
          renglonesDeCosecha.cosechaId,
          filas.map((fila) => fila.cosecha.id),
        ),
      )
      .orderBy(asc(renglonesDeCosecha.creadoEn), asc(renglonesDeCosecha.id));
    return filas.map((fila) =>
      aDto(
        fila,
        detalle.filter((d) => d.renglon.cosechaId === fila.cosecha.id),
      ),
    );
  }

  private consultaBase() {
    return transaccionEnCurso()
      .select({ cosecha: cosechas, cicloCodigo: ciclos.codigo, bodegaNombre: bodegas.nombre })
      .from(cosechas)
      .innerJoin(ciclos, eq(cosechas.cicloId, ciclos.id))
      .innerJoin(bodegas, eq(cosechas.bodegaId, bodegas.id));
  }
}
