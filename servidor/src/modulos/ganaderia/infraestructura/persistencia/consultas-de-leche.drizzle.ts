import { and, asc, desc, eq, gte, inArray, lte, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ControlLecheroDto,
  EntregaDeLecheDto,
  FiltroDeBalanceDeLeche,
  FiltroDeControles,
  FiltroDeOrdenos,
  OrdenoDto,
} from '../../aplicacion/dto/leche.dto.js';
import type { ConsultasDeLeche, DatosParaElBalanceDeLeche } from '../../aplicacion/puertos/consultas-de-leche.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { animales } from './animales.tablas.js';
import { controlesLecheros } from './controles-lecheros.tablas.js';
import { entregasDeLeche, ordenos } from './ordenos.tablas.js';

/** El máximo de filas que devuelve una lista: la pantalla pide por finca y rango de fechas. */
const MAXIMO_DE_LA_LISTA = 1000;

const columnasDeControl = {
  id: controlesLecheros.id,
  hembraId: controlesLecheros.hembraId,
  arete: animales.arete,
  fecha: controlesLecheros.fecha,
  litros: controlesLecheros.litros,
  destino: controlesLecheros.destino,
  retiroForzado: controlesLecheros.retiroForzado,
  jornadaId: controlesLecheros.jornadaId,
};

const entregaDto = (fila: typeof entregasDeLeche.$inferSelect): EntregaDeLecheDto => ({
  id: fila.id,
  compradorId: fila.compradorId,
  comprador: fila.comprador,
  litros: fila.litros,
  referencia: fila.referencia,
});

/** Lee ordeños, entregas y controles lecheros; la seguridad (RLS) limita lo que ve cada quien. */
export class ConsultasDeLecheDrizzle implements ConsultasDeLeche {
  async obtenerOrdeno(ordenoId: string): Promise<OrdenoDto> {
    const [ordeno] = await this.conEntregas(eq(ordenos.id, ordenoId));
    if (!ordeno) throw new RecursoNoEncontrado('El ordeño');
    return ordeno;
  }

  listarOrdenos({ localidadId, especie, desde, hasta }: FiltroDeOrdenos): Promise<OrdenoDto[]> {
    const condicion = and(
      localidadId ? eq(ordenos.localidadId, localidadId) : undefined,
      especie ? eq(ordenos.especie, especie) : undefined,
      desde ? gte(ordenos.fecha, desde) : undefined,
      hasta ? lte(ordenos.fecha, hasta) : undefined,
    );
    return this.conEntregas(condicion);
  }

  async obtenerControl(controlId: string): Promise<ControlLecheroDto> {
    const [fila] = await this.consultaDeControles().where(eq(controlesLecheros.id, controlId));
    if (!fila) throw new RecursoNoEncontrado('El control lechero');
    return fila;
  }

  listarControles({ hembraId, localidadId, jornadaId, desde, hasta }: FiltroDeControles): Promise<ControlLecheroDto[]> {
    return this.consultaDeControles()
      .where(
        and(
          hembraId ? eq(controlesLecheros.hembraId, hembraId) : undefined,
          localidadId ? eq(animales.localidadId, localidadId) : undefined,
          jornadaId ? eq(controlesLecheros.jornadaId, jornadaId) : undefined,
          desde ? gte(controlesLecheros.fecha, desde) : undefined,
          hasta ? lte(controlesLecheros.fecha, hasta) : undefined,
        ),
      )
      .orderBy(desc(controlesLecheros.fecha), desc(controlesLecheros.creadoEn), desc(controlesLecheros.id))
      .limit(MAXIMO_DE_LA_LISTA);
  }

  controlesDeLaJornada(jornadaId: string): Promise<ControlLecheroDto[]> {
    return this.consultaDeControles()
      .where(eq(controlesLecheros.jornadaId, jornadaId))
      .orderBy(asc(controlesLecheros.fecha), asc(controlesLecheros.id));
  }

  async paraElBalance(filtro: FiltroDeBalanceDeLeche): Promise<DatosParaElBalanceDeLeche> {
    const { localidadId, especie, compradorId } = filtro;
    const delRango = and(gte(ordenos.fecha, filtro.desde), lte(ordenos.fecha, filtro.hasta));
    const filas = await transaccionEnCurso()
      .select()
      .from(ordenos)
      .where(
        and(
          delRango,
          localidadId ? eq(ordenos.localidadId, localidadId) : undefined,
          especie ? eq(ordenos.especie, especie) : undefined,
        ),
      )
      .orderBy(asc(ordenos.fecha), asc(ordenos.id));
    const entregas = await this.entregasDe(filas, compradorId);
    const controles = await this.controlesParaElBalance(filtro);
    return { ordenos: filas, entregas, controles, fincas: await this.nombresDeFincas([...filas, ...controles]) };
  }

  /** Los nombres de las fincas de esas filas. */
  private async nombresDeFincas(filas: { localidadId: string }[]): Promise<Map<string, string>> {
    const ids = [...new Set(filas.map((fila) => fila.localidadId))];
    if (ids.length === 0) return new Map();
    const fincas = await transaccionEnCurso()
      .select({ id: localidades.id, nombre: localidades.nombre })
      .from(localidades)
      .where(inArray(localidades.id, ids));
    return new Map(fincas.map((finca) => [finca.id, finca.nombre]));
  }

  /** Cada entrega con la fecha, la finca y la especie de su ordeño; con `compradorId`, solo las de ese tercero. */
  private async entregasDe(filas: (typeof ordenos.$inferSelect)[], compradorId?: string) {
    if (filas.length === 0) return [];
    const porOrdeno = new Map(filas.map((fila) => [fila.id, fila]));
    const entregas = await transaccionEnCurso()
      .select()
      .from(entregasDeLeche)
      .where(
        and(
          inArray(entregasDeLeche.ordenoId, [...porOrdeno.keys()]),
          compradorId ? eq(entregasDeLeche.compradorId, compradorId) : undefined,
        ),
      );
    return entregas.map((entrega) => {
      const { fecha, localidadId, especie } = porOrdeno.get(entrega.ordenoId)!;
      const { compradorId: tercero, comprador, litros } = entrega;
      return { fecha, localidadId, especie, compradorId: tercero, comprador, litros };
    });
  }

  /** Los controles del rango con la finca actual y la especie de cada hembra. */
  private controlesParaElBalance({ desde, hasta, localidadId, especie }: FiltroDeBalanceDeLeche) {
    return transaccionEnCurso()
      .select({
        fecha: controlesLecheros.fecha,
        localidadId: animales.localidadId,
        especie: animales.especie,
        litros: controlesLecheros.litros,
      })
      .from(controlesLecheros)
      .innerJoin(animales, eq(animales.id, controlesLecheros.hembraId))
      .where(
        and(
          gte(controlesLecheros.fecha, desde),
          lte(controlesLecheros.fecha, hasta),
          localidadId ? eq(animales.localidadId, localidadId) : undefined,
          especie ? eq(animales.especie, especie) : undefined,
        ),
      );
  }

  private async conEntregas(condicion: SQL | undefined): Promise<OrdenoDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(ordenos)
      .where(condicion)
      .orderBy(desc(ordenos.fecha), asc(ordenos.turno), asc(ordenos.id))
      .limit(MAXIMO_DE_LA_LISTA);
    if (filas.length === 0) return [];
    const entregas = await transaccionEnCurso()
      .select()
      .from(entregasDeLeche)
      .where(
        inArray(
          entregasDeLeche.ordenoId,
          filas.map((fila) => fila.id),
        ),
      )
      .orderBy(asc(entregasDeLeche.creadoEn), asc(entregasDeLeche.id));
    return filas.map((fila) => {
      const { empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...datos } = fila;
      return { ...datos, entregas: entregas.filter((e) => e.ordenoId === fila.id).map(entregaDto) };
    });
  }

  private consultaDeControles() {
    return transaccionEnCurso()
      .select(columnasDeControl)
      .from(controlesLecheros)
      .innerJoin(animales, eq(animales.id, controlesLecheros.hembraId));
  }
}
