import { sql } from 'drizzle-orm';
import { boolean, text, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { nombreNormalizado } from '../../../core/base-datos/nombre-normalizado.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { esquemaBancos } from './esquema.tablas.js';

/** Los conceptos de cada empresa; la seguridad por empresa (RLS) oculta las de otras. */
export const conceptos = esquemaBancos.table(
  'conceptos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    aplicaA: text().$type<'credito' | 'debito' | 'ambos'>().notNull(),
    actividadDeFlujo: text().$type<'operacion' | 'inversion' | 'financiamiento' | 'ninguna'>().notNull(),
    grupoDeFlujo: text(),
    esCargoBancario: boolean().default(false).notNull(),
    pideDatosDeIntereses: boolean().default(false).notNull(),
    admiteFactura: boolean().default(false).notNull(),
    /** Movimiento que nunca se asigna a la producción de Cultivos (comisiones, intereses; NIIF 25.2). */
    noAsignableAProduccion: boolean().default(false).notNull(),
    /**
     * Solo se mira en notas de débito: `false` en los cargos del banco y los conceptos de sistema (el dinero ya salió o
     * no es una decisión de pago). Quien la cambia necesita `bancos.solicitudes.aprobar`.
     */
    pideAprobacion: boolean().default(true).notNull(),
    claveDeSistema: text(),
    activo: boolean().default(true).notNull(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    uniqueIndex('conceptos_nombre_unico').on(t.empresaId, nombreNormalizado(t.nombre)),
    /** Permite la llave foránea compuesta de `movimientos` (mismo concepto, misma empresa). */
    unique('conceptos_id_empresa_unico').on(t.id, t.empresaId),
    uniqueIndex('conceptos_clave_de_sistema_unica')
      .on(t.empresaId, t.claveDeSistema)
      .where(sql`${t.claveDeSistema} is not null`),
    politicaPorEmpresa(),
  ],
);
