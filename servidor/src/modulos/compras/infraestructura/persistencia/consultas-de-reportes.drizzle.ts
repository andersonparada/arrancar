import { and, desc, eq, sql } from 'drizzle-orm';
import { ZONA_HORARIA_POR_OMISION } from '../../../core/compartido/dominio/fecha-local.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { documentos } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { proveedores } from '../../../terceros/infraestructura/persistencia/proveedores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { ConsultasDeReportes, RangoDeFechas } from '../../aplicacion/puertos/reportes.js';
import { numeroDeOrden } from '../../dominio/texto-de-la-orden.js';
import { comprasDelLibro } from './compras-sin-orden.consulta.js';
import { excepciones } from './excepciones.tablas.js';
import { lineasDeReporte } from './lineas-de-reporte.consulta.js';
import { ordenes } from './ordenes.tablas.js';

const dia = sql<string>`to_char(${excepciones.creadoEn} at time zone ${sql.raw(`'${ZONA_HORARIA_POR_OMISION}'`)}, 'YYYY-MM-DD')`;

const aceptadas = ({ desde, hasta }: RangoDeFechas) =>
  transaccionEnCurso()
    .select({
      excepcion: excepciones,
      fecha: dia,
      orden: ordenes,
      proveedor: terceros.nombreMostrar,
      documento: sql<string>`concat_ws('-', nullif(${documentos.serie}, ''), ${documentos.numero})`,
      aceptadaPor: sql<string | null>`nullif(trim(${usuarios.nombres} || ' ' || ${usuarios.apellidos}), '')`,
    })
    .from(excepciones)
    .innerJoin(ordenes, eq(ordenes.id, excepciones.ordenId))
    .innerJoin(documentos, eq(documentos.id, excepciones.documentoDeCompraId))
    .innerJoin(proveedores, eq(proveedores.id, ordenes.proveedorId))
    .innerJoin(terceros, eq(terceros.id, proveedores.terceroId))
    .leftJoin(usuarios, eq(usuarios.id, excepciones.aceptadaPor))
    .where(and(eq(excepciones.vigente, true), sql`${dia} between ${desde} and ${hasta}`))
    .orderBy(desc(excepciones.creadoEn), excepciones.id);

export class ConsultasDeReportesDrizzle implements ConsultasDeReportes {
  lineas = lineasDeReporte;
  sinOrden = comprasDelLibro;

  async diferencias(rango: RangoDeFechas) {
    const filas = await aceptadas(rango);
    return filas.map(({ excepcion, orden, ...resto }) => ({
      ...resto,
      orden: numeroDeOrden(orden),
      clase: excepcion.clase,
      motivo: excepcion.motivo,
      propia: excepcion.propia,
      monto: excepcion.monto,
      moneda: orden.moneda,
    }));
  }
}
