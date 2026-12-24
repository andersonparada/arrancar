import { and, asc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type { CicloDto, FiltrosDeCiclos, FilaDeCicloDto, ParcelaDeCicloDto } from '../../aplicacion/dto/ciclo.dto.js';
import type { ConsultasCiclos } from '../../aplicacion/puertos/repositorio-ciclos.js';
import { ciclos, parcelasDeCiclos } from './ciclos.tablas.js';
import { cultivos } from './cultivos.tablas.js';
import { destinos } from './destinos.tablas.js';
import { plantaciones } from './plantaciones.tablas.js';
import { variedades } from './variedades.tablas.js';

const COLUMNAS = {
  ciclo: ciclos,
  localidadNombre: localidades.nombre,
  cultivoNombre: cultivos.nombre,
  variedadNombre: variedades.nombre,
  destinoNombre: destinos.nombre,
  plantacionCodigo: plantaciones.codigo,
};

/** Un ciclo con los nombres de lo que apunta. */
interface FilaDeCicloConNombres {
  ciclo: typeof ciclos.$inferSelect;
  localidadNombre: string;
  cultivoNombre: string;
  variedadNombre: string | null;
  destinoNombre: string | null;
  plantacionCodigo: string | null;
}

/** La parte de la fila de un ciclo que pasa tal cual al DTO. */
function datosDelCiclo({ ciclo, ...nombres }: FilaDeCicloConNombres) {
  const { empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, anuladoEn, anuladoPor, ...datos } = ciclo;
  const { coproductoAparte, subproductoAparte, sinProduccionEsperada, baseDeLaCosecha, ...visibles } = datos;
  return { ...visibles, ...nombres };
}

/** Las condiciones de la lista según los filtros que se pidieron. */
function condiciones(filtros: FiltrosDeCiclos): SQL[] {
  const lista: SQL[] = [];
  if (filtros.localidadId) lista.push(eq(ciclos.localidadId, filtros.localidadId));
  if (filtros.cultivoId) lista.push(eq(ciclos.cultivoId, filtros.cultivoId));
  if (filtros.clase) lista.push(eq(ciclos.clase, filtros.clase));
  if (filtros.estado) lista.push(eq(ciclos.estado, filtros.estado));
  if (filtros.anio) lista.push(sql`extract(year from ${ciclos.fechaDeSiembraPlaneada}) = ${filtros.anio}`);
  if (filtros.parcelaId) {
    lista.push(
      sql`exists (select 1 from ${parcelasDeCiclos} p where p.ciclo_id = ${ciclos.id} and p.parcela_id = ${filtros.parcelaId})`,
    );
  }
  return lista;
}

export class ConsultasCiclosDrizzle implements ConsultasCiclos {
  async listar(filtros: FiltrosDeCiclos): Promise<CicloDto[]> {
    const filas = await this.consultaBase()
      .where(and(...condiciones(filtros)))
      .orderBy(asc(ciclos.fechaDeSiembraPlaneada), asc(ciclos.codigo));
    return this.conParcelas(filas);
  }

  async obtener(cicloId: string): Promise<CicloDto> {
    const filas = await this.consultaBase().where(eq(ciclos.id, cicloId));
    if (filas.length === 0) throw new RecursoNoEncontrado('El ciclo');
    return (await this.conParcelas(filas))[0]!;
  }

  async filasParaExcel(): Promise<FilaDeCicloDto[]> {
    const lista = await this.listar({});
    return lista.flatMap((ciclo) => ciclo.parcelas.map((parcela) => filaDeExcel(ciclo, parcela)));
  }

  /** El ciclo con los nombres de lo que apunta. */
  private consultaBase() {
    return transaccionEnCurso()
      .select(COLUMNAS)
      .from(ciclos)
      .innerJoin(localidades, eq(ciclos.localidadId, localidades.id))
      .innerJoin(cultivos, eq(ciclos.cultivoId, cultivos.id))
      .leftJoin(variedades, eq(ciclos.variedadId, variedades.id))
      .leftJoin(destinos, eq(ciclos.destinoId, destinos.id))
      .leftJoin(plantaciones, eq(ciclos.plantacionId, plantaciones.id));
  }

  private async conParcelas(filas: FilaDeCicloConNombres[]): Promise<CicloDto[]> {
    if (filas.length === 0) return [];
    const ids = filas.map(({ ciclo }) => ciclo.id);
    const deParcelas = await transaccionEnCurso()
      .select({
        cicloId: parcelasDeCiclos.cicloId,
        relacion: parcelasDeCiclos,
        codigo: parcelas.codigo,
        nombre: parcelas.nombre,
      })
      .from(parcelasDeCiclos)
      .innerJoin(parcelas, eq(parcelasDeCiclos.parcelaId, parcelas.id))
      .where(inArray(parcelasDeCiclos.cicloId, ids))
      .orderBy(asc(parcelas.codigo));
    return filas.map((fila) => ({
      ...datosDelCiclo(fila),
      parcelas: deParcelas.filter((p) => p.cicloId === fila.ciclo.id).map(aParcelaDto),
    }));
  }
}

function aParcelaDto(fila: {
  relacion: typeof parcelasDeCiclos.$inferSelect;
  codigo: string;
  nombre: string;
}): ParcelaDeCicloDto {
  const { relacion } = fila;
  return {
    parcelaId: relacion.parcelaId,
    parcelaCodigo: fila.codigo,
    parcelaNombre: fila.nombre,
    areaSembradaM2: relacion.areaSembradaM2,
    cantidadOriginal: relacion.cantidadOriginal,
    unidadOriginal: relacion.unidadOriginal as ParcelaDeCicloDto['unidadOriginal'],
    varasPorLadoDeCuerda: relacion.varasPorLadoDeCuerda,
    factorDeOcupacion: relacion.factorDeOcupacion,
  };
}

function filaDeExcel(ciclo: CicloDto, parcela: ParcelaDeCicloDto): FilaDeCicloDto {
  const { parcelas: _parcelas, id, estado, ...datos } = ciclo;
  return {
    ...datos,
    id,
    parcelaId: parcela.parcelaId,
    parcelaCodigo: parcela.parcelaCodigo,
    cantidad: parcela.cantidadOriginal ?? parcela.areaSembradaM2,
    unidad: parcela.unidadOriginal ?? 'm2',
    varasPorLadoDeCuerda: parcela.varasPorLadoDeCuerda,
    factorDeOcupacion: parcela.factorDeOcupacion,
  };
}
