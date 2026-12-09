import { and, asc, eq, inArray, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type {
  FilaDePlantacionDto,
  FiltrosDePlantaciones,
  ParcelaDePlantacionDto,
  PlantacionDto,
} from '../../aplicacion/dto/plantacion.dto.js';
import type { ConsultasPlantaciones } from '../../aplicacion/puertos/repositorio-plantaciones.js';
import { ciclos } from './ciclos.tablas.js';
import { cultivos } from './cultivos.tablas.js';
import { parcelasDePlantaciones, plantaciones } from './plantaciones.tablas.js';
import { variedades } from './variedades.tablas.js';

/** Una plantación con los nombres de lo que apunta y su ciclo de formación vivo. */
interface FilaDePlantacionConNombres {
  plantacion: typeof plantaciones.$inferSelect;
  localidadNombre: string;
  cultivoNombre: string;
  variedadNombre: string | null;
  cicloDeFormacionId: string | null;
}

function condiciones(filtros: FiltrosDePlantaciones): SQL[] {
  const lista: SQL[] = [];
  if (filtros.localidadId) lista.push(eq(plantaciones.localidadId, filtros.localidadId));
  if (filtros.cultivoId) lista.push(eq(plantaciones.cultivoId, filtros.cultivoId));
  if (filtros.estado) lista.push(eq(plantaciones.estado, filtros.estado));
  return lista;
}

function aDto(fila: FilaDePlantacionConNombres, deParcelas: ParcelaDePlantacionDto[]): PlantacionDto {
  const { plantacion, ...nombres } = fila;
  const { empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...datos } = plantacion;
  return { ...datos, ...nombres, parcelas: deParcelas };
}

export class ConsultasPlantacionesDrizzle implements ConsultasPlantaciones {
  async listar(filtros: FiltrosDePlantaciones): Promise<PlantacionDto[]> {
    const filas = await this.consultaBase()
      .where(and(...condiciones(filtros)))
      .orderBy(asc(plantaciones.codigo));
    return this.conParcelas(filas);
  }

  async obtener(plantacionId: string): Promise<PlantacionDto> {
    const filas = await this.consultaBase().where(eq(plantaciones.id, plantacionId));
    if (filas.length === 0) throw new RecursoNoEncontrado('La plantación');
    return (await this.conParcelas(filas))[0]!;
  }

  async filasParaExcel(): Promise<FilaDePlantacionDto[]> {
    const lista = await this.listar({});
    return lista.flatMap((plantacion) => plantacion.parcelas.map((parcela) => filaDeExcel(plantacion, parcela)));
  }

  private consultaBase() {
    return transaccionEnCurso()
      .select({
        plantacion: plantaciones,
        localidadNombre: localidades.nombre,
        cultivoNombre: cultivos.nombre,
        variedadNombre: variedades.nombre,
        cicloDeFormacionId: ciclos.id,
      })
      .from(plantaciones)
      .innerJoin(localidades, eq(plantaciones.localidadId, localidades.id))
      .innerJoin(cultivos, eq(plantaciones.cultivoId, cultivos.id))
      .leftJoin(variedades, eq(plantaciones.variedadId, variedades.id))
      .leftJoin(
        ciclos,
        and(
          eq(ciclos.plantacionId, plantaciones.id),
          eq(ciclos.clase, 'formacion'),
          inArray(ciclos.estado, ['planificado', 'en_curso', 'cerrado']),
        ),
      );
  }

  private parcelasDe(ids: string[]) {
    return transaccionEnCurso()
      .select({
        plantacionId: parcelasDePlantaciones.plantacionId,
        parcelaId: parcelasDePlantaciones.parcelaId,
        superficieM2: parcelasDePlantaciones.superficieM2,
        parcelaCodigo: parcelas.codigo,
        parcelaNombre: parcelas.nombre,
      })
      .from(parcelasDePlantaciones)
      .innerJoin(parcelas, eq(parcelasDePlantaciones.parcelaId, parcelas.id))
      .where(inArray(parcelasDePlantaciones.plantacionId, ids))
      .orderBy(asc(parcelas.codigo));
  }

  private async conParcelas(filas: FilaDePlantacionConNombres[]): Promise<PlantacionDto[]> {
    if (filas.length === 0) return [];
    const deParcelas = await this.parcelasDe(filas.map(({ plantacion }) => plantacion.id));
    return filas.map((fila) =>
      aDto(
        fila,
        deParcelas
          .filter((p) => p.plantacionId === fila.plantacion.id)
          .map(({ plantacionId: _p, ...parcela }) => parcela),
      ),
    );
  }
}

function filaDeExcel(plantacion: PlantacionDto, parcela: ParcelaDePlantacionDto): FilaDePlantacionDto {
  const { parcelas: _parcelas, ...datos } = plantacion;
  return {
    ...datos,
    parcelaId: parcela.parcelaId,
    parcelaCodigo: parcela.parcelaCodigo,
    cantidad: parcela.superficieM2,
    unidad: 'm2',
    varasPorLadoDeCuerda: null,
  };
}
