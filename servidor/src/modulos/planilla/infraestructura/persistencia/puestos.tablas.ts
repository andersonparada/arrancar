import { boolean, numeric, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type {
  ClaseDeTrabajo,
  DestinoDelCosto,
  Jornada,
  Periodicidad,
  NaturalezaDeLaLabor,
  TipoDePago,
  UnidadDelSalario,
} from '../../dominio/datos-de-puesto.js';
import type { ActividadDeSalarioMinimo } from '../../dominio/salario-minimo.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { reglasDePuesto, unicosDePuesto } from './puestos.restricciones.js';

/**
 * Los puestos de cada empresa (`docs/modulos/diseno-planilla.md` §21.3): la plantilla de lo que se pacta con quien los
 * ocupa. Son un catálogo de la empresa, sin alcance por registro. Las condiciones los copian (PL-3) con una llave
 * `no action`: un puesto con condiciones no se elimina, solo se inactiva.
 */
export const puestos = esquemaPlanilla.table(
  'puestos',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    nombre: text().notNull(),
    descripcion: text(),
    departamentoId: uuid(),
    actividad: text().$type<ActividadDeSalarioMinimo>().notNull(),
    tipoDePago: text().$type<TipoDePago>().notNull(),
    periodicidad: text().$type<Periodicidad>().notNull(),
    salarioBase: numeric({ precision: 14, scale: 2 }),
    unidadDelSalario: text().$type<UnidadDelSalario>(),
    jornada: text().$type<Jornada>().notNull(),
    horasSemanales: numeric({ precision: 4, scale: 1 }),
    destinoDelCosto: text().$type<DestinoDelCosto>().notNull().default('administracion'),
    claseDeTrabajo: text().$type<ClaseDeTrabajo>().notNull(),
    naturalezaDeLaLabor: text().$type<NaturalezaDeLaLabor>().notNull().default('permanente'),
    activo: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...unicosDePuesto(t), ...reglasDePuesto(t), politicaPorEmpresa()],
);
