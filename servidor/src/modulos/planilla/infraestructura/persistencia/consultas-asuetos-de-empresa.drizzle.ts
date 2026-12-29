import { and, asc, eq, getTableColumns, isNull, ne, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { exigirQueExista } from '../../../core/compartido/infraestructura/exigir-que-exista.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { AsuetoDeEmpresaDto } from '../../aplicacion/dto/asueto-de-empresa.dto.js';
import type { ConsultasAsuetosDeEmpresa } from '../../aplicacion/puertos/consultas-asuetos-de-empresa.js';
import { mapeadorDeAsuetoDeEmpresa } from './asueto-de-empresa.mapeador.js';
import { asuetosDeEmpresa } from './asuetos-de-empresa.tablas.js';
import { condiciones } from './condiciones.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';

const columnas = { ...getTableColumns(asuetosDeEmpresa), localidadNombre: localidades.nombre };

export class ConsultasAsuetosDeEmpresaDrizzle implements ConsultasAsuetosDeEmpresa {
  async listar(): Promise<AsuetoDeEmpresaDto[]> {
    const filas = await this.consulta().orderBy(
      sql`${localidades.nombre} asc nulls first`,
      asc(asuetosDeEmpresa.nombre),
    );
    return filas.map(mapeadorDeAsuetoDeEmpresa.aDto);
  }

  async obtener(asuetoDeEmpresaId: string): Promise<AsuetoDeEmpresaDto> {
    const [fila] = await this.consulta().where(eq(asuetosDeEmpresa.id, asuetoDeEmpresaId));
    if (!fila) throw new RecursoNoEncontrado('El asueto de la empresa');
    return mapeadorDeAsuetoDeEmpresa.aDto(fila);
  }

  async localidadEstaActiva(localidadId: string): Promise<boolean> {
    await exigirQueExista(localidades, localidadId, 'La localidad');
    const [fila] = await transaccionEnCurso()
      .select({ activo: localidades.activo })
      .from(localidades)
      .where(eq(localidades.id, localidadId));
    return fila?.activo ?? false;
  }

  async tieneMasDeUnAnio(asuetoDeEmpresaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ antiguo: sql<boolean>`${asuetosDeEmpresa.creadoEn} < now() - interval '1 year'` })
      .from(asuetosDeEmpresa)
      .where(eq(asuetosDeEmpresa.id, asuetoDeEmpresaId));
    return fila?.antiguo ?? false;
  }

  async usadoEnPlanilla(asuetoDeEmpresaId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ usado: boolean }>(
      sql`select planilla.asueto_de_empresa_usado(${asuetoDeEmpresaId}::uuid) as usado`,
    );
    return rows[0]?.usado === true;
  }

  async ultimoDiaPagado(asuetoDeEmpresaId: string): Promise<string | null> {
    const { rows } = await transaccionEnCurso().execute<{ dia: string | null }>(
      sql`select planilla.ultimo_dia_pagado_del_asueto(${asuetoDeEmpresaId}::uuid)::text as dia`,
    );
    return rows[0]?.dia ?? null;
  }

  async anclasDeQuienGanaPorDia(localidadId: string | null): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ fechaAncla: gruposDePago.fechaAncla })
      .from(condiciones)
      .innerJoin(gruposDePago, eq(gruposDePago.id, condiciones.grupoDePagoId))
      .where(
        and(
          ne(condiciones.tipoDePago, 'sueldo'),
          isNull(condiciones.vigenteHasta),
          localidadId === null ? undefined : eq(condiciones.localidadId, localidadId),
        ),
      );
    return filas.map(({ fechaAncla }) => fechaAncla);
  }

  async fiestaLocalEn(localidadId: string | null, fecha: string): Promise<string | null> {
    const { rows } = await transaccionEnCurso().execute<{ nombre: string }>(sql`
      select f.nombre from planilla.fiestas_locales f
       where f.activo and (${localidadId}::uuid is null or f.localidad_id = ${localidadId}::uuid)
         and (f.fecha = ${fecha}::date
              or (f.repeticion = 'anual' and f.mes = extract(month from ${fecha}::date)
                  and f.dia = extract(day from ${fecha}::date)
                  and not exists (select 1 from planilla.fiestas_locales u
                                   where u.activo and u.localidad_id = f.localidad_id and u.repeticion = 'unica'
                                     and extract(year from u.fecha) = extract(year from ${fecha}::date))))
       order by f.nombre limit 1`);
    return rows[0]?.nombre ?? null;
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(asuetosDeEmpresa)
      .leftJoin(localidades, eq(asuetosDeEmpresa.localidadId, localidades.id));
  }
}
