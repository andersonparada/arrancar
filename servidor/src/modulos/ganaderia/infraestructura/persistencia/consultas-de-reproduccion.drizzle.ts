import { areteONombre } from './arete-o-nombre.js';
import { and, asc, desc, eq, gte, lte } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  DiagnosticoDto,
  FiltroDeEventosDeReproduccion,
  FiltroDePartos,
  PartoDto,
  ServicioDto,
} from '../../aplicacion/dto/reproduccion.dto.js';
import type {
  ConsultasDeDiagnosticos,
  ConsultasDePartos,
  ConsultasDeServicios,
} from '../../aplicacion/puertos/consultas-de-reproduccion.js';
import type { Lactancia } from '../../dominio/lactancia.js';
import { animales } from './animales.tablas.js';
import { lactancias, partos } from './partos.tablas.js';
import { diagnosticos, servicios } from './servicios.tablas.js';

/** El máximo de filas que devuelve una lista: la pantalla pide por hembra, por jornada o por rango de fechas. */
const MAXIMO_DE_LA_LISTA = 1000;

const toros = alias(animales, 'toros');

const columnasDeServicio = {
  id: servicios.id,
  hembraId: servicios.hembraId,
  arete: areteONombre(animales),
  fecha: servicios.fecha,
  tipo: servicios.tipo,
  toroId: servicios.toroId,
  toroArete: areteONombre(toros),
  toroExterno: servicios.toroExterno,
  responsable: servicios.responsable,
  jornadaId: servicios.jornadaId,
};

/** Lee `servicios` con los aretes de la hembra y del toro; la seguridad (RLS) limita lo que ve cada quien. */
export class ConsultasDeServiciosDrizzle implements ConsultasDeServicios {
  async obtener(servicioId: string): Promise<ServicioDto> {
    const [fila] = await this.consulta().where(eq(servicios.id, servicioId));
    if (!fila) throw new RecursoNoEncontrado('El servicio');
    return fila;
  }

  listar({ hembraId, jornadaId, desde, hasta }: FiltroDeEventosDeReproduccion): Promise<ServicioDto[]> {
    return this.consulta()
      .where(
        and(
          hembraId ? eq(servicios.hembraId, hembraId) : undefined,
          jornadaId ? eq(servicios.jornadaId, jornadaId) : undefined,
          desde ? gte(servicios.fecha, desde) : undefined,
          hasta ? lte(servicios.fecha, hasta) : undefined,
        ),
      )
      .orderBy(desc(servicios.fecha), desc(servicios.creadoEn), desc(servicios.id))
      .limit(MAXIMO_DE_LA_LISTA);
  }

  deLaJornada(jornadaId: string): Promise<ServicioDto[]> {
    return this.consulta().where(eq(servicios.jornadaId, jornadaId)).orderBy(asc(servicios.fecha), asc(servicios.id));
  }

  deLaHembra(hembraId: string): Promise<ServicioDto[]> {
    return this.consulta().where(eq(servicios.hembraId, hembraId)).orderBy(asc(servicios.fecha), asc(servicios.id));
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnasDeServicio)
      .from(servicios)
      .innerJoin(animales, eq(animales.id, servicios.hembraId))
      .leftJoin(toros, eq(toros.id, servicios.toroId));
  }
}

const columnasDeDiagnostico = {
  id: diagnosticos.id,
  hembraId: diagnosticos.hembraId,
  arete: areteONombre(animales),
  fecha: diagnosticos.fecha,
  metodo: diagnosticos.metodo,
  resultado: diagnosticos.resultado,
  diasDeGestacion: diagnosticos.diasDeGestacion,
  fechaProbableDeParto: diagnosticos.fechaProbableDeParto,
  servicioId: diagnosticos.servicioId,
  jornadaId: diagnosticos.jornadaId,
};

export class ConsultasDeDiagnosticosDrizzle implements ConsultasDeDiagnosticos {
  async obtener(diagnosticoId: string): Promise<DiagnosticoDto> {
    const [fila] = await this.consulta().where(eq(diagnosticos.id, diagnosticoId));
    if (!fila) throw new RecursoNoEncontrado('El diagnóstico');
    return fila;
  }

  listar({ hembraId, jornadaId, desde, hasta }: FiltroDeEventosDeReproduccion): Promise<DiagnosticoDto[]> {
    return this.consulta()
      .where(
        and(
          hembraId ? eq(diagnosticos.hembraId, hembraId) : undefined,
          jornadaId ? eq(diagnosticos.jornadaId, jornadaId) : undefined,
          desde ? gte(diagnosticos.fecha, desde) : undefined,
          hasta ? lte(diagnosticos.fecha, hasta) : undefined,
        ),
      )
      .orderBy(desc(diagnosticos.fecha), desc(diagnosticos.creadoEn), desc(diagnosticos.id))
      .limit(MAXIMO_DE_LA_LISTA);
  }

  deLaJornada(jornadaId: string): Promise<DiagnosticoDto[]> {
    return this.consulta()
      .where(eq(diagnosticos.jornadaId, jornadaId))
      .orderBy(asc(diagnosticos.fecha), asc(diagnosticos.creadoEn), asc(diagnosticos.id));
  }

  deLaHembra(hembraId: string): Promise<DiagnosticoDto[]> {
    return this.consulta()
      .where(eq(diagnosticos.hembraId, hembraId))
      .orderBy(asc(diagnosticos.fecha), asc(diagnosticos.creadoEn), asc(diagnosticos.id));
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnasDeDiagnostico)
      .from(diagnosticos)
      .innerJoin(animales, eq(animales.id, diagnosticos.hembraId));
  }
}

const columnasDeParto = {
  id: partos.id,
  madreId: partos.madreId,
  arete: areteONombre(animales),
  fecha: partos.fecha,
  tipo: partos.tipo,
  criasVivas: partos.criasVivas,
  criasMuertas: partos.criasMuertas,
  criasMomificadas: partos.criasMomificadas,
  servicioId: partos.servicioId,
  loteDeCriasId: partos.loteDeCriasId,
  estado: partos.estado,
  anuladoEn: partos.anuladoEn,
  motivoDeAnulacion: partos.motivoDeAnulacion,
};

type FilaDeParto = Omit<PartoDto, 'anuladoEn'> & { anuladoEn: Date | null };

const comoDto = ({ anuladoEn, ...fila }: FilaDeParto): PartoDto => ({
  ...fila,
  anuladoEn: anuladoEn?.toISOString() ?? null,
});

const columnasDeLaLactancia = {
  id: lactancias.id,
  hembraId: lactancias.hembraId,
  partoId: lactancias.partoId,
  desde: lactancias.desde,
  hasta: lactancias.hasta,
  motivoDeCierre: lactancias.motivoDeCierre,
};

export class ConsultasDePartosDrizzle implements ConsultasDePartos {
  async obtener(partoId: string): Promise<PartoDto> {
    const [fila] = await this.consulta().where(eq(partos.id, partoId));
    if (!fila) throw new RecursoNoEncontrado('El parto');
    return comoDto(fila);
  }

  async listar({ madreId, desde, hasta }: FiltroDePartos): Promise<PartoDto[]> {
    const filas = await this.consulta()
      .where(
        and(
          madreId ? eq(partos.madreId, madreId) : undefined,
          desde ? gte(partos.fecha, desde) : undefined,
          hasta ? lte(partos.fecha, hasta) : undefined,
        ),
      )
      .orderBy(desc(partos.fecha), desc(partos.creadoEn), desc(partos.id))
      .limit(MAXIMO_DE_LA_LISTA);
    return filas.map(comoDto);
  }

  async deLaMadre(madreId: string): Promise<PartoDto[]> {
    const filas = await this.consulta().where(eq(partos.madreId, madreId)).orderBy(asc(partos.fecha), asc(partos.id));
    return filas.map(comoDto);
  }

  lactanciasDeLaHembra(hembraId: string): Promise<Lactancia[]> {
    return transaccionEnCurso()
      .select(columnasDeLaLactancia)
      .from(lactancias)
      .where(eq(lactancias.hembraId, hembraId))
      .orderBy(asc(lactancias.desde));
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnasDeParto)
      .from(partos)
      .innerJoin(animales, eq(animales.id, partos.madreId));
  }
}
