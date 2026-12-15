import { sql } from 'drizzle-orm';
import { boolean, check, date, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { textoRecortado } from '../../../core/base-datos/restricciones.js';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaGanaderia } from './esquema.tablas.js';

/**
 * Los fierros de cada empresa; la seguridad por empresa (RLS) oculta los de otras. El nombre no repite aunque
 * cambien mayúsculas o tildes. La imagen y el documento del registro son archivos de `core.archivos` con dueño `ganaderia.fierros` (GAN-AR).
 */
export const fierros = esquemaGanaderia.table(
  'fierros',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    numeroDeRegistro: text(),
    fechaDeRegistro: date(),
    registradoEn: text(),
    titular: text(),
    imagenArchivoId: uuid().references(() => archivos.id),
    documentoArchivoId: uuid().references(() => archivos.id),
    activo: boolean().default(true).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    uniqueIndex('fierros_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    unique('fierros_numero_de_registro_unico').on(t.empresaId, t.numeroDeRegistro),
    // Destino de la llave compuesta de los fierros de cada animal.
    unique('fierros_id_empresa_unico').on(t.id, t.empresaId),
    // Cada archivo es de un solo fierro (y de una sola de sus dos casillas).
    uniqueIndex('fierros_imagen_archivo_unico')
      .on(t.imagenArchivoId)
      .where(sql`${t.imagenArchivoId} is not null`),
    uniqueIndex('fierros_documento_archivo_unico')
      .on(t.documentoArchivoId)
      .where(sql`${t.documentoArchivoId} is not null`),
    check('fierros_nombre_largo', textoRecortado(t.nombre, 60)),
    check('fierros_numero_de_registro_largo', textoRecortado(t.numeroDeRegistro, 40)),
    check('fierros_registrado_en_largo', textoRecortado(t.registradoEn, 120)),
    check('fierros_titular_largo', textoRecortado(t.titular, 150)),
    politicaPorEmpresa(),
  ],
);
