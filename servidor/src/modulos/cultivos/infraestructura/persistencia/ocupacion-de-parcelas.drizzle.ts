import { and, count, eq, inArray, ne, notInArray, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { OcupacionAbierta, OcupacionDeParcelas } from '../../aplicacion/puertos/siembras.js';
import { textoACentesimas } from '../../dominio/superficie.js';
import { ciclos, parcelasDeCiclos } from './ciclos.tablas.js';
import { parcelasDePlantaciones, plantaciones } from './plantaciones.tablas.js';

const ABIERTOS = ['planificado', 'en_curso'] as const;

/** Lo que los ciclos y las plantaciones ocupan de una parcela, leído por la RLS de la empresa y de la localidad. */
export class OcupacionDeParcelasDrizzle implements OcupacionDeParcelas {
  async abiertasDe(parcelaIds: readonly string[], excluirCicloId: string | null): Promise<OcupacionAbierta[]> {
    const condiciones: SQL[] = [inArray(parcelasDeCiclos.parcelaId, [...parcelaIds]), inArray(ciclos.estado, ABIERTOS)];
    if (excluirCicloId) condiciones.push(ne(ciclos.id, excluirCicloId));
    const filas = await transaccionEnCurso()
      .select({
        parcelaId: parcelasDeCiclos.parcelaId,
        cicloId: ciclos.id,
        codigoDelCiclo: ciclos.codigo,
        clase: ciclos.clase,
        desde: sql<string>`coalesce(${ciclos.fechaDeSiembra}, ${ciclos.fechaDeSiembraPlaneada})`,
        // Un ciclo reabierto ya no ocupa la parcela después de la fecha del cierre revertido (`least` ignora los nulos).
        hasta: sql<string | null>`least(${ciclos.fechaDeCosechaEsperada}, ${ciclos.fechaDeCierreRevertido})`,
        area: parcelasDeCiclos.areaSembradaM2,
        asociado: ciclos.asociadoACicloId,
      })
      .from(parcelasDeCiclos)
      .innerJoin(ciclos, eq(parcelasDeCiclos.cicloId, ciclos.id))
      .where(and(...condiciones));
    return filas.map(({ area, asociado, ...ciclo }) => ({
      ...ciclo,
      areaCentesimas: textoACentesimas(area),
      asociado: asociado !== null,
    }));
  }

  async plantacionesVigentesDe(parcelaId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ codigo: plantaciones.codigo })
      .from(parcelasDePlantaciones)
      .innerJoin(plantaciones, eq(parcelasDePlantaciones.plantacionId, plantaciones.id))
      .where(
        and(eq(parcelasDePlantaciones.parcelaId, parcelaId), notInArray(plantaciones.estado, ['retirada', 'perdida'])),
      );
    return filas.map(({ codigo }) => codigo);
  }

  async plantacionesOcupantesDe(parcelaId: string): Promise<Array<{ codigo: string; desde: string }>> {
    return transaccionEnCurso()
      .select({ codigo: plantaciones.codigo, desde: plantaciones.fechaDeSiembra })
      .from(parcelasDePlantaciones)
      .innerJoin(plantaciones, eq(parcelasDePlantaciones.plantacionId, plantaciones.id))
      .where(
        and(eq(parcelasDePlantaciones.parcelaId, parcelaId), notInArray(plantaciones.estado, ['retirada', 'perdida'])),
      );
  }

  async usosEnHistorial(parcelaId: string): Promise<number> {
    const [deCiclos] = await transaccionEnCurso()
      .select({ total: count() })
      .from(parcelasDeCiclos)
      .where(eq(parcelasDeCiclos.parcelaId, parcelaId));
    const [dePlantaciones] = await transaccionEnCurso()
      .select({ total: count() })
      .from(parcelasDePlantaciones)
      .where(eq(parcelasDePlantaciones.parcelaId, parcelaId));
    return (deCiclos?.total ?? 0) + (dePlantaciones?.total ?? 0);
  }
}
