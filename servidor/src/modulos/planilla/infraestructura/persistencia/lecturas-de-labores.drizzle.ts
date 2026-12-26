import { asc, eq, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type * as puertos from '../../aplicacion/puertos/puertos-de-labores.js';
import { conceptos } from './conceptos.tablas.js';

const COLUMNAS_DEL_CONCEPTO = {
  id: conceptos.id,
  tipo: conceptos.tipo,
  naturaleza: conceptos.naturaleza,
  formaDeCalculo: conceptos.formaDeCalculo,
  activo: conceptos.activo,
};

export class ConceptosDeFormasDrizzle implements puertos.ConceptosDeFormas {
  porClave(clave: string): Promise<puertos.ConceptoDeForma | null> {
    return this.uno(eq(conceptos.claveDeSistema, clave));
  }

  obtener(id: string): Promise<puertos.ConceptoDeForma | null> {
    return this.uno(eq(conceptos.id, id));
  }

  private async uno(condicion: SQL): Promise<puertos.ConceptoDeForma | null> {
    const [fila] = await transaccionEnCurso().select(COLUMNAS_DEL_CONCEPTO).from(conceptos).where(condicion);
    return fila ?? null;
  }
}

export class LocalidadesDeLaboresDrizzle implements puertos.LocalidadesDeLabores {
  visibles(): Promise<puertos.LocalidadDeLabores[]> {
    const { id, nombre, departamentoCodigo, activo } = localidades;
    return transaccionEnCurso()
      .select({ id, nombre, departamentoCodigo, activo })
      .from(localidades)
      .orderBy(asc(nombre));
  }
}

/** Las funciones miran toda la empresa: quien no ve una finca no puede cambiar lo que allí ya se usó. */
export class UsoDeLaboresDrizzle implements puertos.UsoDeLabores {
  async formaEnUso(formaId: string): Promise<boolean> {
    return (await this.valor<boolean>(sql`planilla.forma_de_labor_en_uso(${formaId})`)) === true;
  }

  async precioEnUso(precioId: string): Promise<boolean> {
    return (await this.valor<boolean>(sql`planilla.precio_de_labor_en_uso(${precioId})`)) === true;
  }

  async diasSinSiembra(laborId: string): Promise<string[]> {
    const { rows } = await transaccionEnCurso().execute<{ fecha: string }>(sql`
      select distinct d.fecha::text as fecha
        from planilla.tarjetas_del_dia t
        join planilla.formas_de_labor f on f.id = t.forma_de_labor_id
        join planilla.dias_de_cuadrilla d on d.id = t.dia_id and d.estado = 'vigente'
       where f.labor_id = ${laborId}::uuid and t.vigente and t.modulo_de_rubro is null
         and not exists (
           select 1 from planilla.renglones_del_dia r
             join planilla.novedades n on n.id = r.novedad_id
             join planilla.planillas p on p.id = n.planilla_id
            where r.tarjeta_id = t.id and r.vigente and p.estado in ('aprobada', 'pagada'))
       order by fecha
       limit 5`);
    return rows.map(({ fecha }) => fecha);
  }

  ultimoDiaConPrecio(
    { formaDeLaborId, localidadId }: { formaDeLaborId: string; localidadId: string | null },
    antesDe: string | null,
  ): Promise<string | null> {
    return this.valor<string>(sql`planilla.ultimo_dia_con_precio(${formaDeLaborId}, ${localidadId}, ${antesDe})::text`);
  }

  private async valor<Valor>(expresion: SQL): Promise<Valor | null> {
    const resultado = await transaccionEnCurso().execute(sql`select ${expresion} as valor`);
    return (resultado.rows[0]?.valor as Valor | undefined) ?? null;
  }
}
