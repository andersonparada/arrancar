import { sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FilaDeHistorialDeUsoDto, FilaDeParcelaIncompletaDto } from '../../aplicacion/dto/reportes.dto.js';
import type {
  FiltroDeHistorialLeido,
  FiltroDeSuperficieLeido,
  LecturasDeReportesDeParcelas,
} from '../../aplicacion/puertos/lecturas-de-reportes.js';
import type { HojaDeSuperficie } from '../../dominio/superficie-por-localidad-y-uso.js';

type FilaDeHoja = {
  localidad_id: string;
  localidad: string;
  uso: string | null;
  total: string | null;
  util: string | null;
};

type FilaDeUso = {
  parcela_id: string;
  codigo: string;
  nombre: string;
  localidad: string;
  uso: string;
  detalle: string | null;
  desde: string;
  hasta: string | null;
  licencia_inab: string | null;
};

type FilaIncompleta = {
  parcela_id: string;
  codigo: string;
  nombre: string;
  localidad: string;
  sin_inmueble: boolean;
  sin_medicion: boolean;
};

/**
 * Lee con SQL directo las parcelas, sus mediciones y sus usos. La tabla de parcelas lleva el alcance por localidad
 * (RLS), así que el operador solo ve lo de sus localidades; las demás tablas se leen siempre unidas a ella.
 */
export class LecturasDeReportesDeParcelasDrizzle implements LecturasDeReportesDeParcelas {
  async hojasDeSuperficie({ fecha, localidadId, uso }: FiltroDeSuperficieLeido): Promise<HojaDeSuperficie[]> {
    const { rows } = await transaccionEnCurso().execute<FilaDeHoja>(sql`
      select p.localidad_id, l.nombre as localidad, u.uso,
             round(m.superficie_total_m2 * 100)::bigint::text as total,
             round(m.superficie_util_m2 * 100)::bigint::text as util
        from parcelas.parcelas p
        join empresas.localidades l on l.id = p.localidad_id
        left join lateral (
          select superficie_total_m2, superficie_util_m2 from parcelas.mediciones
           where parcela_id = p.id and estado = 'vigente' and vigente_desde <= ${fecha}::date
           order by vigente_desde desc limit 1) m on true
        left join parcelas.usos u on u.parcela_id = p.id and u.desde <= ${fecha}::date
                                 and (u.hasta is null or u.hasta >= ${fecha}::date)
       where p.activo
         and not exists (select 1 from parcelas.parcelas h where h.parcela_madre_id = p.id and h.activo)
         and (${localidadId ?? null}::uuid is null or p.localidad_id = ${localidadId ?? null}::uuid)
         and (${uso ?? null}::text is null or coalesce(u.uso, 'sin_uso') = ${uso ?? null}::text)`);
    return rows.map((fila) => ({
      localidadId: fila.localidad_id,
      localidadNombre: fila.localidad,
      uso: fila.uso,
      totalCentesimas: Number(fila.total ?? 0),
      utilCentesimas: Number(fila.util ?? 0),
    }));
  }

  async madresConHijasSinMedicion({ fecha, localidadId }: FiltroDeSuperficieLeido): Promise<string[]> {
    const { rows } = await transaccionEnCurso().execute<{ codigo: string }>(sql`
      select p.codigo
        from parcelas.parcelas p
       where p.activo
         and exists (select 1 from parcelas.mediciones m where m.parcela_id = p.id and m.estado = 'vigente'
                        and m.vigente_desde <= ${fecha}::date)
         and exists (
           select 1 from parcelas.parcelas h
            where h.parcela_madre_id = p.id and h.activo
              and not exists (select 1 from parcelas.parcelas n where n.parcela_madre_id = h.id and n.activo)
              and not exists (select 1 from parcelas.mediciones mh where mh.parcela_id = h.id
                                and mh.estado = 'vigente' and mh.vigente_desde <= ${fecha}::date))
         and (${localidadId ?? null}::uuid is null or p.localidad_id = ${localidadId ?? null}::uuid)
       order by p.codigo`);
    return rows.map(({ codigo }) => codigo);
  }

  async historialDeUsos(filtro: FiltroDeHistorialLeido): Promise<FilaDeHistorialDeUsoDto[]> {
    const { desde = null, hasta = null, localidadId = null, uso = null } = filtro;
    const { rows } = await transaccionEnCurso().execute<FilaDeUso>(sql`
      select p.id as parcela_id, p.codigo, p.nombre, l.nombre as localidad,
             u.uso, u.detalle, u.desde::text as desde, u.hasta::text as hasta, u.licencia_inab
        from parcelas.usos u
        join parcelas.parcelas p on p.id = u.parcela_id
        join empresas.localidades l on l.id = p.localidad_id
       where (${hasta}::date is null or u.desde <= ${hasta}::date)
         and (${desde}::date is null or u.hasta is null or u.hasta >= ${desde}::date)
         and (${localidadId}::uuid is null or p.localidad_id = ${localidadId}::uuid)
         and (${uso}::text is null or u.uso = ${uso}::text)
       order by l.nombre, p.codigo, u.desde`);
    return rows.map((fila) => ({
      parcelaId: fila.parcela_id,
      parcelaCodigo: fila.codigo,
      parcelaNombre: fila.nombre,
      localidadNombre: fila.localidad,
      uso: fila.uso,
      detalle: fila.detalle,
      desde: fila.desde,
      hasta: fila.hasta,
      licenciaInab: fila.licencia_inab,
    }));
  }

  async parcelasIncompletas(localidadId: string | undefined): Promise<FilaDeParcelaIncompletaDto[]> {
    const { rows } = await transaccionEnCurso().execute<FilaIncompleta>(sql`
      select * from (
        select p.id as parcela_id, p.codigo, p.nombre, l.nombre as localidad,
               not exists (select 1 from parcelas.parcelas_de_inmuebles i where i.parcela_id = p.id) as sin_inmueble,
               not exists (select 1 from parcelas.mediciones m where m.parcela_id = p.id and m.estado = 'vigente')
                 as sin_medicion
          from parcelas.parcelas p
          join empresas.localidades l on l.id = p.localidad_id
         where p.activo and (${localidadId ?? null}::uuid is null or p.localidad_id = ${localidadId ?? null}::uuid)
      ) t
       where sin_inmueble or sin_medicion
       order by localidad, codigo`);
    return rows.map((fila) => ({
      parcelaId: fila.parcela_id,
      codigo: fila.codigo,
      nombre: fila.nombre,
      localidadNombre: fila.localidad,
      sinInmueble: fila.sin_inmueble,
      sinMedicion: fila.sin_medicion,
    }));
  }

  async alcanceLimitado(): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ limitado: boolean }>(sql`
      select not ('empresas.localidades' = any (string_to_array(coalesce(current_setting('app.alcance_total', true), ''), ',')))
             as limitado`);
    return rows[0]?.limitado ?? true;
  }
}
