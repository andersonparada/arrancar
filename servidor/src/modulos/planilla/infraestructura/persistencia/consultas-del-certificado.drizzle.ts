import { and, desc, eq, gte, inArray, lte, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { DatosParaElCertificado } from '../../aplicacion/dto/certificado.dto.js';
import type { ConsultasDelCertificado } from '../../aplicacion/puertos/puertos-de-impresion.js';
import { condiciones } from './condiciones.tablas.js';
import { planillas } from './planillas.tablas.js';
import { recibos } from './recibos.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { sumarPeriodoConComplementarias } from './periodo-del-certificado.js';
import { trabajadores } from './trabajadores.tablas.js';

/** Lee, bajo la seguridad por empresa, localidad y grupo (RLS), lo que lleva el certificado de trabajo de una relación. */
export class ConsultasDelCertificadoDrizzle implements ConsultasDelCertificado {
  async datos(relacionId: string): Promise<DatosParaElCertificado | null> {
    const [fila] = await transaccionEnCurso()
      .select({ relacion: relacionesLaborales, codigo: trabajadores.codigo, nombre: terceros.nombreMostrar })
      .from(relacionesLaborales)
      .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(eq(relacionesLaborales.id, relacionId));
    const puesto = fila === undefined ? undefined : await this.ultimoPuesto(relacionId);
    if (fila === undefined || puesto === undefined) return null;
    const { relacion } = fila;
    return {
      trabajador: { nombre: fila.nombre, codigo: fila.codigo },
      fechaDeInicio: relacion.fechaDeInicio,
      antiguedadDesde: relacion.antiguedadDesde,
      fechaDeFin: relacion.fechaDeFin,
      causaDeFin: relacion.causaDeFin,
      nombreDelPuesto: puesto.puesto,
      claseDeTrabajo: puesto.clase,
      ultimoPeriodo: await this.ultimoPeriodo(relacionId),
    };
  }

  /** El puesto y la clase de trabajo de la última condición de la relación. */
  private async ultimoPuesto(relacionId: string) {
    const [condicion] = await transaccionEnCurso()
      .select({ puesto: condiciones.nombreDelPuesto, clase: condiciones.claseDeTrabajo })
      .from(condiciones)
      .where(eq(condiciones.relacionId, relacionId))
      .orderBy(desc(condiciones.vigenteDesde))
      .limit(1);
    return condicion;
  }

  /**
   * El período de pago de la planilla ordinaria aprobada o pagada más reciente (no el de una de finiquito, aguinaldo o
   * complementaria), con lo ordinario y extraordinario de sus complementarias, que completan ese mismo período, y lo de
   * los goces de vacaciones que caen en él.
   */
  private async ultimoPeriodo(relacionId: string): Promise<DatosParaElCertificado['ultimoPeriodo']> {
    const deLaRelacion = eq(recibos.relacionId, relacionId);
    const [ultima] = await this.recibosDe([deLaRelacion, eq(recibos.tipoDePlanilla, 'ordinaria')])
      .orderBy(desc(recibos.periodoHasta), desc(planillas.numero), desc(planillas.id))
      .limit(1);
    if (ultima === undefined) return null;
    const complementarias = await this.recibosDe([
      deLaRelacion,
      eq(recibos.tipoDePlanilla, 'complementaria'),
      eq(planillas.complementaA, ultima.planillaId),
    ]);
    const vacaciones = await this.recibosDe([
      deLaRelacion,
      eq(recibos.tipoDePlanilla, 'vacaciones'),
      lte(recibos.periodoDesde, ultima.hasta),
      gte(recibos.periodoHasta, ultima.desde),
    ]);
    return sumarPeriodoConComplementarias(ultima, complementarias, vacaciones);
  }

  /** Los recibos vigentes de planillas aprobadas o pagadas que cumplen las condiciones dadas. */
  private recibosDe(filtros: SQL[]) {
    return transaccionEnCurso()
      .select({
        planillaId: recibos.planillaId,
        desde: recibos.periodoDesde,
        hasta: recibos.periodoHasta,
        ordinaria: recibos.baseOrdinaria,
        conExtraordinario: recibos.baseVacaciones,
      })
      .from(recibos)
      .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
      .where(and(eq(recibos.vigente, true), inArray(planillas.estado, ['aprobada', 'pagada']), ...filtros));
  }
}
