import { count } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { partidas } from '../../../contabilidad/infraestructura/persistencia/partidas.tablas.js';
import { documentos as compras } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { documentos as ventas } from '../../../libro-de-ventas/infraestructura/persistencia/documentos.tablas.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import '../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { mediador } from '../../../core/mediador/contexto.js';
import type { ActividadFiscal } from '../../aplicacion/puertos/actividad-fiscal.js';

const LO_QUE_SE_REVISA: readonly (readonly [PgTable, string])[] = [
  [ventas, 'documentos en el libro de ventas'],
  [compras, 'documentos en el libro de compras'],
  [partidas, 'partidas de contabilidad'],
];

/**
 * Lee, sin escribir, las tablas de otros módulos; la seguridad por filas deja ver solo las de la empresa. Los módulos
 * que emiten (Ventas) se preguntan por el mediador, porque son ellos los que usan las tablas de este.
 */
export class ActividadFiscalDrizzle implements ActividadFiscal {
  async describir(operador: Operador): Promise<string[]> {
    const hay: string[] = [];
    for (const [tabla, nombre] of LO_QUE_SE_REVISA) {
      const [fila] = await transaccionEnCurso().select({ total: count() }).from(tabla);
      if (fila!.total > 0) hay.push(nombre);
    }
    const pregunta = 'facturacion-fel.actividad_de_practica';
    const emisores = await mediador.preguntarATodosLosInstalados(operador, pregunta, {});
    return [...hay, ...emisores.flatMap(({ respuesta }) => respuesta ?? [])];
  }
}
