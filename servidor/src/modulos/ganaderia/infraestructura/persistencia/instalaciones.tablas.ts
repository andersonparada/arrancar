import { sql } from 'drizzle-orm';
import { boolean, check, foreignKey, integer, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { enSql, textoRecortado } from '../../../core/base-datos/restricciones.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/accesos-a-localidades.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { TIPOS_DE_INSTALACION, type TipoDeInstalacion } from '../../dominio/instalacion.js';
import { esquemaGanaderia } from './esquema.tablas.js';

/**
 * Galpones, corrales y demás instalaciones de cada finca (GP-19 = a). Además de la seguridad por empresa (RLS), cada
 * usuario solo ve las de las fincas que ve. El único `(id, empresa_id, localidad_id)` es la llave de
 * `lotes.instalacion_id`, que impide que un lote esté en una instalación de otra finca.
 */
export const instalaciones = esquemaGanaderia.table(
  'instalaciones',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    localidadId: uuid().notNull(),
    nombre: text().notNull(),
    tipo: text().$type<TipoDeInstalacion>().notNull(),
    capacidad: integer(),
    activo: boolean().default(true).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    foreignKey({
      name: 'instalaciones_localidad_fk',
      columns: [t.localidadId, t.empresaId],
      foreignColumns: [localidades.id, localidades.empresaId],
    }),
    uniqueIndex('instalaciones_nombre_unico').on(t.empresaId, t.localidadId, nombreNormalizado(t.nombre)),
    unique('instalaciones_id_empresa_localidad_unico').on(t.id, t.empresaId, t.localidadId),
    check('instalaciones_nombre_largo', textoRecortado(t.nombre, 80)),
    check('instalaciones_tipo_valido', sql`${t.tipo} in (${enSql(TIPOS_DE_INSTALACION)})`),
    check('instalaciones_capacidad_positiva', sql`${t.capacidad} is null or ${t.capacidad} > 0`),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
  ],
);
