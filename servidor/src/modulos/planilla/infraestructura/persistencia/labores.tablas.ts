import { boolean, date, numeric, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type * as datos from '../../dominio/datos-de-labor.js';
import type { ActividadDeSalarioMinimo } from '../../dominio/salario-minimo.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { reglasDeForma, reglasDeLabor, reglasDePrecio } from './labores.restricciones.js';

const deLaEmpresa = () =>
  uuid()
    .notNull()
    .references(() => empresas.id, { onDelete: 'cascade' });

/** Los trabajos que se hacen en la empresa (`docs/modulos/diseno-dia-de-la-cuadrilla.md` §5.1). */
export const labores = esquemaPlanilla.table(
  'labores',
  {
    id: idPrimario(),
    empresaId: deLaEmpresa(),
    nombre: text().notNull(),
    destinoDelCosto: text().$type<datos.DestinoDeLabor>(),
    actividad: text().$type<ActividadDeSalarioMinimo>(),
    construccionOMejora: boolean().notNull().default(false),
    peligrosa: boolean().notNull().default(false),
    activo: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...reglasDeLabor(t), politicaPorEmpresa()],
);

/** Cómo se paga cada labor: cada tarjeta que ve quien anota el día (§5.2). */
export const formasDeLabor = esquemaPlanilla.table(
  'formas_de_labor',
  {
    id: idPrimario(),
    empresaId: deLaEmpresa(),
    laborId: uuid().notNull(),
    variante: text(),
    forma: text().$type<datos.FormaDePagoDeLabor>().notNull(),
    unidad: text(),
    medida: text(),
    usaJornalDeLaPersona: boolean().notNull(),
    seSumaAlDia: boolean().notNull().default(false),
    cantidadPropuesta: text().$type<datos.CantidadPropuesta>().notNull().default('por_persona'),
    m2PorUnidad: numeric({ precision: 14, scale: 4 }),
    conceptoId: uuid().notNull(),
    predeterminada: boolean().notNull().default(false),
    activo: boolean().notNull().default(true),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...reglasDeForma(t, labores), politicaPorEmpresa()],
);

/**
 * Los precios con vigencia (§5.3). Sin alcance por localidad a propósito: con un precio oculto se copiaría el general
 * sin decirlo; quién ve las cifras lo decide la API. No se borran ni se corrigen: solo se anulan.
 */
export const preciosDeLabor = esquemaPlanilla.table(
  'precios_de_labor',
  {
    id: idPrimario(),
    empresaId: deLaEmpresa(),
    formaDeLaborId: uuid().notNull(),
    localidadId: uuid(),
    precio: numeric({ precision: 14, scale: 4 }).notNull(),
    vigenteDesde: date().notNull(),
    motivo: text(),
    acuerdoFirmadoEn: date(),
    estado: text().$type<datos.EstadoDePrecio>().notNull().default('vigente'),
    anuladoEn: timestamp({ withTimezone: true }),
    anuladoPor: uuid(),
    motivoDeAnulacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...reglasDePrecio(t, formasDeLabor), politicaPorEmpresa()],
);
