import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { and, asc, count, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type {
  ConteoDto,
  FichaDeConteoDto,
  FiltroDeConteos,
  LineaDeConteoDto,
} from '../../aplicacion/dto/conteo.dto.js';
import type { ConsultasConteos } from '../../aplicacion/puertos/consultas-conteos.js';
import { claseDeDiferencia, diferenciaDe } from '../../dominio/diferencias-de-conteo.js';
import { animalesContados, conteos, lineasDeConteo } from './conteos.tablas.js';
import { lotes } from './lotes.tablas.js';

const instante = (columna: AnyPgColumn) =>
  sql<string | null>`to_char(${columna} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`;

const columnas = {
  id: conteos.id,
  localidadId: conteos.localidadId,
  localidadNombre: localidades.nombre,
  fecha: conteos.fecha,
  alcance: conteos.alcance,
  responsable: conteos.responsable,
  jornadaId: conteos.jornadaId,
  estado: conteos.estado,
  cerradoEn: instante(conteos.cerradoEn),
  observaciones: conteos.observaciones,
  anuladoEn: instante(conteos.anuladoEn),
  motivoDeAnulacion: conteos.motivoDeAnulacion,
};

/** El máximo de conteos que devuelve una lista: la pantalla pide por finca, estado o rango de fechas. */
const MAXIMO_DE_LA_LISTA = 500;

function aLineaDto(fila: {
  loteId: string | null;
  loteCodigo: string | null;
  parcelaId: string | null;
  parcelaNombre: string | null;
  especie: LineaDeConteoDto['especie'];
  categoria: string;
  propiedad: LineaDeConteoDto['propiedad'];
  cabezasContadas: number;
  cabezasEnSistema: number | null;
}): LineaDeConteoDto {
  const { cabezasContadas, cabezasEnSistema } = fila;
  const diferencia = cabezasEnSistema === null ? null : diferenciaDe(cabezasContadas, cabezasEnSistema);
  return { ...fila, diferencia, clase: diferencia === null ? null : claseDeDiferencia(diferencia) };
}

/** Lee `conteos` con el nombre de la finca y, la ficha, con sus líneas; la seguridad (RLS) limita lo que ve cada quien. */
export class ConsultasConteosDrizzle implements ConsultasConteos {
  async obtener(conteoId: string): Promise<FichaDeConteoDto> {
    const [fila] = await this.consulta().where(eq(conteos.id, conteoId));
    if (!fila) throw new RecursoNoEncontrado('El conteo');
    const lineas = (await this.lineas(conteoId)).map(aLineaDto);
    const [vistos] = await transaccionEnCurso()
      .select({ n: count() })
      .from(animalesContados)
      .where(eq(animalesContados.conteoId, conteoId));
    const totalEnSistema = fila.estado === 'cerrado' ? suma(lineas.map((l) => l.cabezasEnSistema ?? 0)) : null;
    return {
      ...fila,
      lineas,
      animalesContados: vistos?.n ?? 0,
      totalContadas: suma(lineas.map((l) => l.cabezasContadas)),
      totalEnSistema,
    };
  }

  listar({ localidadId, estado, desde, hasta }: FiltroDeConteos): Promise<ConteoDto[]> {
    return this.consulta()
      .where(
        and(
          localidadId ? eq(conteos.localidadId, localidadId) : undefined,
          estado ? eq(conteos.estado, estado) : undefined,
          desde ? gte(conteos.fecha, desde) : undefined,
          hasta ? lte(conteos.fecha, hasta) : undefined,
        ),
      )
      .orderBy(desc(conteos.fecha), desc(conteos.creadoEn), desc(conteos.id))
      .limit(MAXIMO_DE_LA_LISTA);
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(conteos)
      .innerJoin(localidades, eq(localidades.id, conteos.localidadId));
  }

  private lineas(conteoId: string) {
    return transaccionEnCurso()
      .select({
        loteId: lineasDeConteo.loteId,
        loteCodigo: lotes.codigo,
        parcelaId: lineasDeConteo.parcelaId,
        parcelaNombre: parcelas.nombre,
        especie: lineasDeConteo.especie,
        categoria: lineasDeConteo.categoria,
        propiedad: lineasDeConteo.propiedad,
        cabezasContadas: lineasDeConteo.cabezasContadas,
        cabezasEnSistema: lineasDeConteo.cabezasEnSistema,
      })
      .from(lineasDeConteo)
      .leftJoin(parcelas, eq(parcelas.id, lineasDeConteo.parcelaId))
      .leftJoin(lotes, eq(lotes.id, lineasDeConteo.loteId))
      .where(eq(lineasDeConteo.conteoId, conteoId))
      .orderBy(asc(parcelas.nombre), asc(lineasDeConteo.especie), asc(lineasDeConteo.categoria), asc(lotes.codigo));
  }
}

const suma = (valores: number[]): number => valores.reduce((total, valor) => total + valor, 0);
