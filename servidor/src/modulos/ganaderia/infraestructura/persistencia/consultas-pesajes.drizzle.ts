import { areteONombre } from './arete-o-nombre.js';
import { and, asc, desc, eq, gte, lte } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FiltroDePesajes, PesajeDeLoteDto, PesajeDto } from '../../aplicacion/dto/pesaje.dto.js';
import type { ConsultasPesajes, ConsultasPesajesDeLote } from '../../aplicacion/puertos/consultas-pesajes.js';
import { pesoPromedio } from '../../dominio/ganancia-diaria.js';
import { animales } from './animales.tablas.js';
import { pesajes, pesajesDeLote } from './pesajes.tablas.js';

/** El máximo de pesajes que devuelve una lista: la pantalla pide por animal, por jornada o por rango de fechas. */
const MAXIMO_DE_LA_LISTA = 1000;

const columnas = {
  id: pesajes.id,
  animalId: pesajes.animalId,
  arete: areteONombre(animales),
  fecha: pesajes.fecha,
  pesoKg: pesajes.pesoKg,
  metodo: pesajes.metodo,
  condicionCorporal: pesajes.condicionCorporal,
  jornadaId: pesajes.jornadaId,
  esAlDestete: pesajes.esAlDestete,
};

/** Lee `pesajes` con el arete del animal; la seguridad (RLS) limita lo que ve cada quien. */
export class ConsultasPesajesDrizzle implements ConsultasPesajes {
  async obtener(pesajeId: string): Promise<PesajeDto> {
    const [fila] = await this.consulta().where(eq(pesajes.id, pesajeId));
    if (!fila) throw new RecursoNoEncontrado('El pesaje');
    return fila;
  }

  listar({ animalId, jornadaId, desde, hasta }: FiltroDePesajes): Promise<PesajeDto[]> {
    return this.consulta()
      .where(
        and(
          animalId ? eq(pesajes.animalId, animalId) : undefined,
          jornadaId ? eq(pesajes.jornadaId, jornadaId) : undefined,
          desde ? gte(pesajes.fecha, desde) : undefined,
          hasta ? lte(pesajes.fecha, hasta) : undefined,
        ),
      )
      .orderBy(desc(pesajes.fecha), desc(pesajes.creadoEn), desc(pesajes.id))
      .limit(MAXIMO_DE_LA_LISTA);
  }

  deLaJornada(jornadaId: string): Promise<PesajeDto[]> {
    return this.consulta().where(eq(pesajes.jornadaId, jornadaId)).orderBy(asc(pesajes.fecha), asc(pesajes.id));
  }

  delAnimal(animalId: string): Promise<PesajeDto[]> {
    return this.consulta().where(eq(pesajes.animalId, animalId)).orderBy(asc(pesajes.fecha));
  }

  private consulta() {
    return transaccionEnCurso().select(columnas).from(pesajes).innerJoin(animales, eq(animales.id, pesajes.animalId));
  }
}

type FilaDeLote = Omit<PesajeDeLoteDto, 'pesoPromedioKg'>;

const conPromedio = (fila: FilaDeLote): PesajeDeLoteDto => ({
  ...fila,
  pesoPromedioKg: pesoPromedio(Number(fila.pesoTotalKg), fila.cabezasPesadas),
});

const columnasDeLote = {
  id: pesajesDeLote.id,
  loteId: pesajesDeLote.loteId,
  fecha: pesajesDeLote.fecha,
  cabezasPesadas: pesajesDeLote.cabezasPesadas,
  pesoTotalKg: pesajesDeLote.pesoTotalKg,
  observaciones: pesajesDeLote.observaciones,
};

export class ConsultasPesajesDeLoteDrizzle implements ConsultasPesajesDeLote {
  async obtener(pesajeId: string): Promise<PesajeDeLoteDto> {
    const [fila] = await transaccionEnCurso()
      .select(columnasDeLote)
      .from(pesajesDeLote)
      .where(eq(pesajesDeLote.id, pesajeId));
    if (!fila) throw new RecursoNoEncontrado('El pesaje del lote');
    return conPromedio(fila);
  }

  async delLote(loteId: string): Promise<PesajeDeLoteDto[]> {
    const filas = await transaccionEnCurso()
      .select(columnasDeLote)
      .from(pesajesDeLote)
      .where(eq(pesajesDeLote.loteId, loteId))
      .orderBy(asc(pesajesDeLote.fecha));
    return filas.map(conPromedio);
  }
}
