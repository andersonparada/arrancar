import { sql } from 'drizzle-orm';
import { date, pgPolicy, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance, politicaPorAlcanceOpcional } from '../../../core/base-datos/alcance.js';
import {
  autoria,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
  rolAplicacion,
} from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { llavesDeProteccionDeMaternidad } from './protecciones-de-maternidad.llaves.js';
import { reglasDeProteccionDeMaternidad } from './protecciones-de-maternidad.restricciones.js';

/**
 * Defensa en profundidad de un dato de salud (H4 de la revisión de `seguridad` de PL-EL): la tabla solo responde si la
 * transacción declaró `app.datos_sensibles = 'si'`, y eso solo lo hace el repositorio de protecciones. Un `join` olvidado
 * en otra consulta no ve filas.
 */
const exigirDatosSensibles = () => {
  const condicion = sql`current_setting('app.datos_sensibles', true) = 'si'`;
  return pgPolicy('solo_con_datos_sensibles', {
    as: 'restrictive',
    for: 'all',
    to: rolAplicacion,
    using: condicion,
    withCheck: condicion,
  });
};

/**
 * Las fechas del embarazo y la lactancia de una persona, y la autorización judicial si la hay (CT arts. 151 c, 152 y
 * 153; `docs/modulos/diseno-planilla.md` §34). **Dato de salud**: solo fechas, sin diagnóstico, archivos ni texto libre.
 * Solo el repositorio y la consulta de protecciones importan este archivo (lo revisa una prueba). No se borra: se
 * anula con motivo, y se conserva mientras exista la empresa.
 */
export const proteccionesDeMaternidad = esquemaPlanilla.table(
  'protecciones_de_maternidad',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    trabajadorId: uuid().notNull(),
    relacionId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid(),
    fechaDeAviso: date({ mode: 'string' }).notNull(),
    fechaDeCertificacion: date({ mode: 'string' }),
    fechaProbableDeParto: date({ mode: 'string' }),
    fechaRealDeParto: date({ mode: 'string' }),
    fechaFinDeLactancia: date({ mode: 'string' }),
    fechaFinDeProteccion: date({ mode: 'string' }),
    juzgado: text(),
    expediente: text(),
    fechaDeAutorizacion: date({ mode: 'string' }),
    anuladaEn: timestamp({ withTimezone: true }),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeProteccionDeMaternidad(t),
    ...reglasDeProteccionDeMaternidad(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcanceOpcional(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
    exigirDatosSensibles(),
  ],
);
