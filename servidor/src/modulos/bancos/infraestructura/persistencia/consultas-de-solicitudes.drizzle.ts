import { and, count, desc, eq, gte, lte, sql, type SQL } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SolicitudDto } from '../../aplicacion/dto/solicitud.dto.js';
import type { FiltroDeSolicitudes, SolicitudDetalladaDto } from '../../aplicacion/dto/solicitud-detallada.dto.js';
import type { ConsultasDeSolicitudes } from '../../aplicacion/puertos/repositorio-de-solicitudes.js';
import { mapeadorDeSolicitud } from './solicitud.mapeador.js';
import { solicitudes } from './solicitudes.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import {
  aDetallada,
  aprobacionesPorSolicitud,
  enCualquierCuenta,
  sinLaReferenciaDelBanco,
  solicitudesConNombres,
} from './solicitudes-detalladas.consulta.js';

type Criterios = FiltroDeSolicitudes & { usuarioId: string };

/** Las condiciones del filtro; lo que falte no filtra. */
function condiciones(filtro: Criterios): SQL | undefined {
  const { estado, tipo, cuentaBancariaId, desde, hasta, soloMias, sinReferencia, usuarioId } = filtro;
  return and(
    estado ? eq(solicitudes.estado, estado) : undefined,
    tipo ? eq(solicitudes.tipo, tipo) : undefined,
    cuentaBancariaId ? enCualquierCuenta(cuentaBancariaId) : undefined,
    desde ? gte(solicitudes.fecha, desde) : undefined,
    hasta ? lte(solicitudes.fecha, hasta) : undefined,
    soloMias ? eq(solicitudes.creadoPor, usuarioId) : undefined,
    sinReferencia ? sinLaReferenciaDelBanco : undefined,
  );
}

/** Lecturas de las solicitudes; la tabla tiene seguridad por empresa (RLS), así que no se filtra por empresa. */
export class ConsultasDeSolicitudesDrizzle implements ConsultasDeSolicitudes {
  async obtener(solicitudId: string): Promise<SolicitudDto> {
    const [fila] = await transaccionEnCurso()
      .select({ solicitud: solicitudes, terceroNombre: terceros.nombreMostrar })
      .from(solicitudes)
      .leftJoin(terceros, eq(terceros.id, solicitudes.terceroId))
      .where(eq(solicitudes.id, solicitudId));
    if (!fila) throw new RecursoNoEncontrado('La solicitud');
    return mapeadorDeSolicitud.aDto({ ...fila.solicitud, terceroNombre: fila.terceroNombre });
  }

  async detallada(solicitudId: string): Promise<SolicitudDetalladaDto> {
    const [fila] = await solicitudesConNombres(eq(solicitudes.id, solicitudId));
    if (!fila) throw new RecursoNoEncontrado('La solicitud');
    const aprobaciones = await aprobacionesPorSolicitud([solicitudId]);
    return aDetallada(fila, aprobaciones.get(solicitudId) ?? []);
  }

  async listar(
    filtro: Criterios,
    pagina?: { numero: number; porPagina: number },
  ): Promise<{ solicitudes: SolicitudDetalladaDto[]; total: number }> {
    const donde = condiciones(filtro);
    const consulta = solicitudesConNombres(donde).orderBy(desc(solicitudes.creadoEn), desc(solicitudes.numero));
    const filas = await (pagina
      ? consulta.limit(pagina.porPagina).offset((pagina.numero - 1) * pagina.porPagina)
      : consulta);
    const aprobaciones = await aprobacionesPorSolicitud(filas.map(({ solicitud }) => solicitud.id));
    const [conteo] = await transaccionEnCurso().select({ total: count() }).from(solicitudes).where(donde);
    return {
      solicitudes: filas.map((fila) => aDetallada(fila, aprobaciones.get(fila.solicitud.id) ?? [])),
      total: conteo?.total ?? 0,
    };
  }

  async contarSinReferencia(diasSinReferencia: number): Promise<number> {
    const [conteo] = await transaccionEnCurso()
      .select({ total: count() })
      .from(solicitudes)
      .where(
        and(
          sinLaReferenciaDelBanco,
          sql`${solicitudes.resueltaEn} <= now() - make_interval(days => ${diasSinReferencia})`,
        ),
      );
    return conteo?.total ?? 0;
  }
}
