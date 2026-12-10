import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CicloEnMarcha, CiclosParaRepartir } from '../../aplicacion/puertos/repartos.js';
import { ultimoDiaDelMes } from '../../dominio/meses.js';
import { ciclos, parcelasDeCiclos } from './ciclos.tablas.js';

/**
 * Los ciclos que reciben la bolsa de un mes: los `en_curso` de la localidad que empezaron (siembra real o, sin ella,
 * la planeada) a más tardar el último día del mes, con el área y el factor de cada parcela. Un ciclo ya cerrado no
 * recibe: su costo real ya se liquidó. La seguridad por localidad (RLS) deja ver solo lo que el operador ve.
 */
export class CiclosParaRepartirDrizzle implements CiclosParaRepartir {
  async enMarcha(localidadId: string, mes: string): Promise<CicloEnMarcha[]> {
    const filas = await this.ciclosDe(localidadId, mes);
    if (filas.length === 0) return [];
    const parcelas = await this.parcelasDe(filas.map((fila) => fila.cicloId));
    return filas.map(({ fechaPlaneada, ...fila }) => ({
      ...fila,
      fechaDeSiembra: fila.fechaDeSiembra ?? fechaPlaneada,
      parcelas: parcelas.filter((parcela) => parcela.cicloId === fila.cicloId),
    }));
  }

  private ciclosDe(localidadId: string, mes: string) {
    return transaccionEnCurso()
      .select({
        cicloId: ciclos.id,
        codigo: ciclos.codigo,
        asociadoACicloId: ciclos.asociadoACicloId,
        fechaDeSiembra: ciclos.fechaDeSiembra,
        fechaPlaneada: ciclos.fechaDeSiembraPlaneada,
      })
      .from(ciclos)
      .where(
        and(
          eq(ciclos.localidadId, localidadId),
          eq(ciclos.estado, 'en_curso'),
          sql`coalesce(${ciclos.fechaDeSiembra}, ${ciclos.fechaDeSiembraPlaneada}) <= ${ultimoDiaDelMes(mes)}`,
        ),
      )
      .orderBy(asc(ciclos.codigo));
  }

  private parcelasDe(cicloIds: string[]) {
    return transaccionEnCurso()
      .select({
        cicloId: parcelasDeCiclos.cicloId,
        parcelaId: parcelasDeCiclos.parcelaId,
        areaSembradaM2: parcelasDeCiclos.areaSembradaM2,
        factorDeOcupacion: parcelasDeCiclos.factorDeOcupacion,
      })
      .from(parcelasDeCiclos)
      .where(inArray(parcelasDeCiclos.cicloId, cicloIds));
  }
}
