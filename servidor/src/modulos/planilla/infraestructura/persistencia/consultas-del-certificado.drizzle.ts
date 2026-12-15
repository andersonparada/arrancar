import { and, desc, eq, inArray, ne } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { DatosParaElCertificado } from '../../aplicacion/dto/certificado.dto.js';
import type { ConsultasDelCertificado } from '../../aplicacion/puertos/puertos-de-impresion.js';
import { condiciones } from './condiciones.tablas.js';
import { planillas } from './planillas.tablas.js';
import { recibos } from './recibos.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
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

  /** El recibo más reciente de una planilla aprobada o pagada que no sea de finiquito (es de un solo día): su período de pago. */
  private async ultimoPeriodo(relacionId: string): Promise<DatosParaElCertificado['ultimoPeriodo']> {
    const [ultimo] = await transaccionEnCurso()
      .select({
        desde: recibos.periodoDesde,
        hasta: recibos.periodoHasta,
        ordinaria: recibos.baseOrdinaria,
        conExtraordinario: recibos.baseVacaciones,
      })
      .from(recibos)
      .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
      .where(
        and(
          eq(recibos.relacionId, relacionId),
          eq(recibos.vigente, true),
          ne(recibos.tipoDePlanilla, 'finiquito'),
          inArray(planillas.estado, ['aprobada', 'pagada']),
        ),
      )
      .orderBy(desc(recibos.periodoHasta))
      .limit(1);
    if (ultimo === undefined) return null;
    const ordinario = aCentavos(ultimo.ordinaria ?? '0');
    const total = aCentavos(ultimo.conExtraordinario ?? '0');
    return { desde: ultimo.desde, hasta: ultimo.hasta, ordinario, extraordinario: Math.max(total - ordinario, 0) };
  }
}
