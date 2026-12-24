import { boolean, date, text, uuid } from 'drizzle-orm/pg-core';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { EstadoDeInscripcion } from '../../dominio/datos-patronales.js';
import type { ActividadDeSalarioMinimo } from '../../dominio/salario-minimo.js';
import { reglasDeDatosPatronales } from './datos-patronales.restricciones.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Los datos de la empresa como patrono: inscripción en el IGSS, IRTRA, INTECAP y libro de salarios. Una fila por empresa
 * (`docs/modulos/diseno-planilla.md` §5.5); mientras no exista, valen los datos por omisión del dominio.
 */
export const datosPatronales = esquemaPlanilla.table(
  'datos_patronales',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    estadoDeInscripcion: text().$type<EstadoDeInscripcion>().notNull().default('no_inscrita'),
    fechaDeTramite: date({ mode: 'string' }),
    numeroPatronal: text(),
    fechaDeInscripcion: date({ mode: 'string' }),
    aplicaIrtra: boolean().notNull().default(true),
    motivoSinIrtra: text(),
    aplicaIntecap: boolean().notNull().default(true),
    motivoSinIntecap: text(),
    actividadPredeterminada: text().$type<ActividadDeSalarioMinimo>().notNull().default('no_agricola'),
    libroDeSalariosAutorizacion: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [...reglasDeDatosPatronales(t), politicaPorEmpresa()],
);
