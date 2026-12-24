import { and, asc, desc, eq, gte, inArray, sql, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { bodegas } from '../../../inventarios/infraestructura/persistencia/bodegas.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type { CosechaDto, FiltrosDeCosechas, RenglonDeCosechaDto } from '../../aplicacion/dto/cosecha.dto.js';
import type { ConsultasDeCosechas } from '../../aplicacion/puertos/cosechas.js';
import { ciclos, parcelasDeCiclos } from './ciclos.tablas.js';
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

interface ParcelaDelCiclo {
  cicloId: string;
  parcelaId: string;
  codigo: string;
  nombre: string;
}

interface Detalle {
  renglones: FilaDeRenglon[];
  parcelas: ParcelaDelCiclo[];
}

/** La parcela anotada o, con una sola en el ciclo, esa (el cálculo de la renta ya la toma como suya). */
function parcelaParaVer(parcelaId: string | null, delCiclo: readonly ParcelaDelCiclo[]) {
  const unica = delCiclo.length === 1 ? delCiclo[0] : undefined;
  const parcela = parcelaId === null ? unica : delCiclo.find((p) => p.parcelaId === parcelaId);
  return {
    parcela: parcela ? { codigo: parcela.codigo, nombre: parcela.nombre } : null,
    sinParcelaAnotada: parcelaId === null && delCiclo.length > 1,
  };
}

function aDto({ cosecha, ...nombres }: FilaDeCosecha, detalle: Detalle): CosechaDto {
  const { id, anio, numero, cicloId, localidadId, parcelaId, fecha, bodegaId, documentoDeInventarioId } = cosecha;
  const { costoTotal, valuacion, avisoDeCarencia, observaciones, estado, recibidaTrasCierre } = cosecha;
  return {
    ...{ id, anio, numero, cicloId, localidadId, parcelaId, fecha, bodegaId, documentoDeInventarioId },
    ...{ costoTotal, valuacion, avisoDeCarencia, observaciones, estado, recibidaTrasCierre },
    ...nombres,
    ...parcelaParaVer(
      parcelaId,
      detalle.parcelas.filter((p) => p.cicloId === cicloId),
    ),
    fechaDeAnulacion: cosecha.fechaDeAnulacion,
    motivoDeAnulacion: cosecha.motivoDeAnulacion,
    renglones: detalle.renglones.map(renglonADto),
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
    const renglones = await this.renglonesDe(filas.map((fila) => fila.cosecha.id));
    const parcelas = await this.parcelasDe(filas.map((fila) => fila.cosecha.cicloId));
    return filas.map((fila) =>
      aDto(fila, { renglones: renglones.filter((r) => r.renglon.cosechaId === fila.cosecha.id), parcelas }),
    );
  }

  private renglonesDe(cosechaIds: string[]): Promise<FilaDeRenglon[]> {
    return transaccionEnCurso()
      .select({ renglon: renglonesDeCosecha, articuloCodigo: articulos.codigo, articuloNombre: articulos.nombre })
      .from(renglonesDeCosecha)
      .innerJoin(articulos, eq(renglonesDeCosecha.articuloId, articulos.id))
      .where(inArray(renglonesDeCosecha.cosechaId, cosechaIds))
      .orderBy(asc(renglonesDeCosecha.creadoEn), asc(renglonesDeCosecha.id));
  }

  /** Las parcelas de esos ciclos, también de los cerrados: de ahí sale el nombre que se muestra. */
  private parcelasDe(cicloIds: string[]): Promise<ParcelaDelCiclo[]> {
    return transaccionEnCurso()
      .select({
        cicloId: parcelasDeCiclos.cicloId,
        parcelaId: parcelasDeCiclos.parcelaId,
        codigo: parcelas.codigo,
        nombre: parcelas.nombre,
      })
      .from(parcelasDeCiclos)
      .innerJoin(parcelas, eq(parcelasDeCiclos.parcelaId, parcelas.id))
      .where(inArray(parcelasDeCiclos.cicloId, cicloIds));
  }

  private consultaBase() {
    return transaccionEnCurso()
      .select({ cosecha: cosechas, cicloCodigo: ciclos.codigo, bodegaNombre: bodegas.nombre })
      .from(cosechas)
      .innerJoin(ciclos, eq(cosechas.cicloId, ciclos.id))
      .innerJoin(bodegas, eq(cosechas.bodegaId, bodegas.id));
  }
}
