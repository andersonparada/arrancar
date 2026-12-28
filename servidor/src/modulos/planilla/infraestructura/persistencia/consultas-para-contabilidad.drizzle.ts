import { and, asc, count, eq, inArray, isNull, lte, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { ConsultasParaContabilidad } from '../../aplicacion/puertos/puertos-de-provisiones.js';
import { conceptos } from './conceptos.tablas.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { planillas } from './planillas.tablas.js';
import { recibos } from './recibos.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

const NATURALEZAS_QUE_RETIENEN_PARA_TERCEROS = [
  'embargo_alimentos',
  'embargo_judicial',
  'prestamo_de_tercero',
  'cuota_sindical',
  'otro_descuento_voluntario',
] as const;

/** Lo que Contabilidad puede enlazar de Planilla: los conceptos y las localidades de la empresa (RLS por empresa). */
export class ConsultasParaContabilidadDrizzle implements ConsultasParaContabilidad {
  async conceptosParaEnlazar(naturalezas?: readonly string[]) {
    const consulta = transaccionEnCurso()
      .select({ id: conceptos.id, nombre: conceptos.nombre, activo: conceptos.activo })
      .from(conceptos);
    const filas = await (
      naturalezas ? consulta.where(inArray(conceptos.naturaleza, [...naturalezas] as never)) : consulta
    ).orderBy(asc(conceptos.ordenEnRecibo), asc(conceptos.nombre));
    return filas;
  }

  async localidadesParaEnlazar() {
    return transaccionEnCurso()
      .select({ id: localidades.id, nombre: localidades.nombre, activo: localidades.activo })
      .from(localidades)
      .orderBy(asc(localidades.nombre));
  }

  async vacacionesConSuSueldo(al: string): Promise<{ personas: number; dias: number }> {
    const { rows } = await transaccionEnCurso().execute<{ personas: number; dias: string }>(
      sql`select personas, dias::text as dias from planilla.goces_con_su_sueldo(${al}::date)`,
    );
    return { personas: rows[0]?.personas ?? 0, dias: Number(rows[0]?.dias ?? 0) };
  }

  async retencionesSinBeneficiario(al: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(lineasDeRecibo)
      .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
      .innerJoin(planillas, eq(planillas.id, recibos.planillaId))
      .leftJoin(descuentosProgramados, eq(descuentosProgramados.id, lineasDeRecibo.descuentoProgramadoId))
      .where(
        and(
          inArray(planillas.estado, ['aprobada', 'pagada']),
          lte(planillas.fechaDeDevengo, al),
          eq(lineasDeRecibo.tipo, 'descuento'),
          inArray(lineasDeRecibo.naturaleza, [...NATURALEZAS_QUE_RETIENEN_PARA_TERCEROS]),
          isNull(descuentosProgramados.beneficiarioTerceroId),
        ),
      );
    return fila?.total ?? 0;
  }

  /** La ficha pasa por la seguridad por filas de `trabajadores`: fuera del alcance del usuario no hay nombre. */
  async nombresDeTrabajadoresALaVista(terceroIds: readonly string[]) {
    if (terceroIds.length === 0) return new Map<string, string>();
    const filas = await transaccionEnCurso()
      .select({ id: terceros.id, nombre: terceros.nombreMostrar })
      .from(trabajadores)
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(inArray(trabajadores.terceroId, [...terceroIds]));
    return new Map(filas.map(({ id, nombre }) => [id, nombre]));
  }
}
