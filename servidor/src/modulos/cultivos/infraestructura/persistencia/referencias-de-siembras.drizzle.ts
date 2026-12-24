import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type {
  AsociadoAbierto,
  CicloParaAsociar,
  PlantacionParaCiclo,
  ReferenciasDeSiembras,
} from '../../aplicacion/puertos/siembras.js';
import type { CultivoParaSiembra } from '../../dominio/reglas-de-clase.js';
import { textoACentesimas } from '../../dominio/superficie.js';
import { asignaciones } from './asignaciones.tablas.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { ciclos, parcelasDeCiclos } from './ciclos.tablas.js';
import { cosechas } from './cosechas.tablas.js';
import { costosDelCiclo } from './costos-del-ciclo.tablas.js';
import { divisionesDeCiclo } from './divisiones-de-ciclo.tablas.js';
import { labores } from './labores.tablas.js';
import { cultivos } from './cultivos.tablas.js';
import { destinos } from './destinos.tablas.js';
import { plantaciones } from './plantaciones.tablas.js';
import { variedades } from './variedades.tablas.js';

/** Lo que ciclos y plantaciones comprueban de otros registros, buscado por la RLS de la empresa y de la localidad. */
export class ReferenciasDeSiembrasDrizzle implements ReferenciasDeSiembras {
  async cultivo(cultivoId: string): Promise<CultivoParaSiembra & { activo: boolean }> {
    const [fila] = await transaccionEnCurso()
      .select({ clase: cultivos.clase, tratamientoDeSiembra: cultivos.tratamientoDeSiembra, activo: cultivos.activo })
      .from(cultivos)
      .where(eq(cultivos.id, cultivoId));
    if (!fila) throw new RecursoNoEncontrado('El cultivo');
    return fila;
  }

  async variedadEsDelCultivo(variedadId: string, cultivoId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: variedades.id })
      .from(variedades)
      .where(and(eq(variedades.id, variedadId), eq(variedades.cultivoId, cultivoId)));
    return fila !== undefined;
  }

  async destinoExiste(destinoId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: destinos.id })
      .from(destinos)
      .where(eq(destinos.id, destinoId));
    return fila !== undefined;
  }

  async localidadActiva(localidadId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ activo: localidades.activo })
      .from(localidades)
      .where(eq(localidades.id, localidadId));
    if (!fila) throw new RecursoNoEncontrado('La localidad');
    return fila.activo;
  }

  async plantacion(plantacionId: string): Promise<PlantacionParaCiclo | null> {
    const [fila] = await transaccionEnCurso()
      .select({ localidadId: plantaciones.localidadId, cultivoId: plantaciones.cultivoId, estado: plantaciones.estado })
      .from(plantaciones)
      .where(eq(plantaciones.id, plantacionId));
    return fila ?? null;
  }

  /** Lee el ciclo con candado compartido: anular o editar al principal espera a que termine quien le crea un asociado. */
  async ciclo(cicloId: string): Promise<CicloParaAsociar | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        localidadId: ciclos.localidadId,
        cultivoId: ciclos.cultivoId,
        estado: ciclos.estado,
        asociadoACicloId: ciclos.asociadoACicloId,
      })
      .from(ciclos)
      .where(eq(ciclos.id, cicloId))
      .for('share');
    if (!fila) return null;
    const { estado, ...resto } = fila;
    return {
      ...resto,
      abierto: estado === 'planificado' || estado === 'en_curso',
      parcelas: await this.parcelasDe(cicloId),
    };
  }

  async tieneAsociados(cicloId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: ciclos.id })
      .from(ciclos)
      .where(eq(ciclos.asociadoACicloId, cicloId))
      .limit(1);
    return fila !== undefined;
  }

  /** Hay movimientos si queda una labor o aplicación vigente o un saldo distinto de cero en algún rubro del auxiliar. */
  async cicloTieneMovimientos(cicloId: string): Promise<boolean> {
    const bd = transaccionEnCurso();
    const [labor] = await bd
      .select({ id: labores.id })
      .from(labores)
      .where(and(eq(labores.cicloId, cicloId), eq(labores.estado, 'vigente')))
      .limit(1);
    if (labor) return true;
    const [aplicacion] = await bd
      .select({ id: aplicaciones.id })
      .from(aplicaciones)
      .where(and(eq(aplicaciones.cicloId, cicloId), eq(aplicaciones.estado, 'vigente')))
      .limit(1);
    if (aplicacion) return true;
    const saldos = await bd
      .select({ rubroId: costosDelCiclo.rubroId })
      .from(costosDelCiclo)
      .where(eq(costosDelCiclo.cicloId, cicloId))
      .groupBy(costosDelCiclo.rubroId)
      .having(sql`sum(${costosDelCiclo.monto}) <> 0`);
    return saldos.length > 0;
  }

  async estaEnDivisionVigente(cicloId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: divisionesDeCiclo.id })
      .from(divisionesDeCiclo)
      .where(
        and(
          eq(divisionesDeCiclo.estado, 'vigente'),
          or(eq(divisionesDeCiclo.cicloDeOrigenId, cicloId), eq(divisionesDeCiclo.cicloNuevoId, cicloId)),
        ),
      )
      .limit(1);
    return fila !== undefined;
  }

  async contratosConRentaEnCiclo(cicloId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ contratoId: asignaciones.contratoId })
      .from(asignaciones)
      .where(
        and(
          eq(asignaciones.cicloId, cicloId),
          eq(asignaciones.origen, 'renta_en_especie'),
          eq(asignaciones.estado, 'vigente'),
        ),
      );
    return filas.flatMap(({ contratoId }) => (contratoId ? [contratoId] : []));
  }

  async parcelasConLabores(cicloId: string, parcelaIds: readonly string[]): Promise<string[]> {
    if (parcelaIds.length === 0) return [];
    const bd = transaccionEnCurso();
    const deLabores = await bd
      .selectDistinct({ parcelaId: labores.parcelaId })
      .from(labores)
      .where(and(eq(labores.cicloId, cicloId), inArray(labores.parcelaId, [...parcelaIds])));
    const deAplicaciones = await bd
      .selectDistinct({ parcelaId: aplicaciones.parcelaId })
      .from(aplicaciones)
      .where(and(eq(aplicaciones.cicloId, cicloId), inArray(aplicaciones.parcelaId, [...parcelaIds])));
    const ids = [...deLabores, ...deAplicaciones].flatMap((fila) => (fila.parcelaId ? [fila.parcelaId] : []));
    return [...new Set(ids)];
  }

  /** Revisa sobre las cosechas: una parcela que el usuario no ve también cuenta, sin sus datos (nula). */
  async parcelasConCosechas(cicloId: string, parcelaIds: readonly string[]) {
    if (parcelaIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .selectDistinct({ codigo: parcelas.codigo, nombre: parcelas.nombre })
      .from(cosechas)
      .leftJoin(parcelas, eq(parcelas.id, cosechas.parcelaId))
      .where(and(eq(cosechas.cicloId, cicloId), inArray(cosechas.parcelaId, [...parcelaIds])))
      .orderBy(parcelas.codigo);
    return filas.map(({ codigo, nombre }) => (codigo === null || nombre === null ? null : { codigo, nombre }));
  }

  async asociadosAbiertosDe(cicloId: string): Promise<AsociadoAbierto[]> {
    const filas = await transaccionEnCurso()
      .select({ id: ciclos.id, codigo: ciclos.codigo })
      .from(ciclos)
      .where(and(eq(ciclos.asociadoACicloId, cicloId), inArray(ciclos.estado, ['planificado', 'en_curso'])));
    const asociados: AsociadoAbierto[] = [];
    for (const { id, codigo } of filas) asociados.push({ codigo, parcelas: await this.parcelasDe(id) });
    return asociados;
  }

  private async parcelasDe(cicloId: string): Promise<CicloParaAsociar['parcelas']> {
    const filas = await transaccionEnCurso()
      .select({ parcelaId: parcelasDeCiclos.parcelaId, area: parcelasDeCiclos.areaSembradaM2 })
      .from(parcelasDeCiclos)
      .where(eq(parcelasDeCiclos.cicloId, cicloId));
    return filas.map(({ parcelaId, area }) => ({ parcelaId, areaCentesimas: textoACentesimas(area) }));
  }
}
