import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDeCostoEstimado,
  ConsultasDeLaboresSinPlanilla,
  FilaPendienteDeCosto,
} from '../../aplicacion/puertos/puertos-del-estimado.js';

interface Fila extends Record<string, unknown> {
  labor_del_dia_id: string;
  fecha: string;
  con_sueldo: boolean;
  cotiza: boolean;
  salarial: string;
  aparte: string;
  partes: string;
  pendientes: number;
  incompletos: number;
}

const aFila = (fila: Fila): FilaPendienteDeCosto => ({
  laborDelDiaId: fila.labor_del_dia_id,
  fecha: fila.fecha,
  conSueldo: fila.con_sueldo,
  cotiza: fila.cotiza,
  salarialCentavos: aCentavos(fila.salarial),
  aparteCentavos: aCentavos(fila.aparte),
  partes: Math.round(Number(fila.partes) * 10_000),
  pendientes: fila.pendientes,
  incompletos: fila.incompletos,
});

export class ConsultasDeCostoEstimadoDrizzle implements ConsultasDeCostoEstimado, ConsultasDeLaboresSinPlanilla {
  async pendientes(localidadId: string, desde: string, hasta: string): Promise<FilaPendienteDeCosto[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(sql`
      select labor_del_dia_id, fecha::text, con_sueldo, cotiza, salarial::text, aparte::text, partes::text, pendientes, incompletos
        from planilla.costo_estimado_de_labores(${localidadId}::uuid, ${desde}::date, ${hasta}::date)
       order by fecha, labor_del_dia_id`);
    return rows.map(aFila);
  }

  async pendientesDeTodas(hasta: string): Promise<FilaPendienteDeCosto[]> {
    const { rows } = await transaccionEnCurso().execute<Fila>(sql`
      select f.labor_del_dia_id, f.fecha::text, f.con_sueldo, f.cotiza, f.salarial::text, f.aparte::text, f.partes::text,
             f.pendientes, f.incompletos
        from empresas.localidades l
       cross join lateral planilla.costo_estimado_de_labores(l.id, date '1900-01-01', ${hasta}::date, false) f
       order by f.fecha, f.labor_del_dia_id`);
    return rows.map(aFila);
  }
}
