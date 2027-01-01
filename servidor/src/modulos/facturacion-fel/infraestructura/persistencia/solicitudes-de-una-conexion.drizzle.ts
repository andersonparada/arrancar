import { and, count, countDistinct, eq, inArray, isNull, notInArray, or, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SolicitudesDeUnaConexion } from '../../aplicacion/puertos/cambio-de-certificador.js';
import { TIPOS_DE_NOTA } from '../../dominio/conexion.js';
import { RepositorioDeSolicitudesDrizzle } from './repositorio-de-solicitudes.drizzle.js';
import { solicitudes } from './solicitudes.tablas.js';

/** Pendiente es que nunca llegó al certificador: se puede mandar a otro. */
const sinEnviar = (conexionId: string, tiposDte: readonly string[]) =>
  and(
    eq(solicitudes.conexionId, conexionId),
    eq(solicitudes.estado, 'pendiente'),
    eq(solicitudes.operacion, 'emitir'),
    eq(solicitudes.clase, 'documento'),
    inArray(solicitudes.tipoDte, [...tiposDte]),
    notInArray(solicitudes.tipoDte, [...TIPOS_DE_NOTA]),
  );

/** Si el mismo documento tiene una emisión posterior que cumpla la condición. */
const hayPosterior = (condicion: SQL) => sql`exists (select 1 from ${solicitudes} n
  where n.recurso_dueno = ${solicitudes.recursoDueno} and n.documento_dueno_id = ${solicitudes.documentoDuenoId}
    and n.operacion = 'emitir' and n.creado_en > ${solicitudes.creadoEn} and ${condicion})`;

/** La misma regla que impide apagar el módulo, para las facturas de venta; las notas rechazadas no cuentan. */
const rechazadaSinResolver = and(
  eq(solicitudes.recursoDueno, 'cuentas-por-cobrar.ventas'),
  eq(solicitudes.operacion, 'emitir'),
  eq(solicitudes.clase, 'documento'),
  notInArray(solicitudes.tipoDte, [...TIPOS_DE_NOTA]),
  or(
    and(
      eq(solicitudes.aceptacion, 'rechazada'),
      isNull(solicitudes.anuladoEn),
      isNull(solicitudes.rechazoResuelto),
      sql`not ${hayPosterior(sql`n.estado = 'certificada'`)}`,
    ),
    and(eq(solicitudes.estado, 'rechazada'), isNull(solicitudes.atendidaEn), sql`not ${hayPosterior(sql`true`)}`),
  ),
);

const notaSinDecidir = and(
  eq(solicitudes.operacion, 'emitir'),
  eq(solicitudes.clase, 'documento'),
  inArray(solicitudes.tipoDte, [...TIPOS_DE_NOTA]),
  eq(solicitudes.aceptacion, 'rechazada'),
  isNull(solicitudes.anuladoEn),
  isNull(solicitudes.rechazoResuelto),
  sql`not ${hayPosterior(sql`n.estado = 'certificada' and n.aceptacion is distinct from 'rechazada'`)}`,
);

export class SolicitudesDeUnaConexionDrizzle
  extends RepositorioDeSolicitudesDrizzle
  implements SolicitudesDeUnaConexion
{
  async porPasar(conexionId: string, tiposDte: readonly string[]): Promise<number> {
    if (tiposDte.length === 0) return 0;
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(solicitudes)
      .where(sinEnviar(conexionId, tiposDte));
    return fila!.total;
  }

  async contarRechazadasSinResolver(conexionId: string): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(solicitudes)
      .where(and(eq(solicitudes.conexionId, conexionId), rechazadaSinResolver));
    return fila!.total;
  }

  async contarNotasSinDecidir(conexionId: string): Promise<number> {
    const documento = sql`(${solicitudes.recursoDueno}, ${solicitudes.documentoDuenoId})`;
    const [fila] = await transaccionEnCurso()
      .select({ total: countDistinct(documento) })
      .from(solicitudes)
      .where(and(eq(solicitudes.conexionId, conexionId), notaSinDecidir));
    return fila!.total;
  }

  async pasar({ anteriorId, nuevaId, tiposDte }: { anteriorId: string; nuevaId: string; tiposDte: readonly string[] }) {
    if (tiposDte.length === 0) return 0;
    const pasadas = await transaccionEnCurso()
      .update(solicitudes)
      .set({ conexionId: nuevaId, proximoIntentoEn: new Date() })
      .where(sinEnviar(anteriorId, tiposDte))
      .returning({ id: solicitudes.id });
    return pasadas.length;
  }
}
