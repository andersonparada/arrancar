import { date, numeric, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance, politicaPorAlcanceOpcional } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { llavesDeSaldoInicial } from './saldos-iniciales.llaves.js';
import { reglasDeSaldoInicial } from './saldos-iniciales.restricciones.js';

const dinero = () => numeric({ precision: 14, scale: 2 }).notNull().default('0');

/**
 * Lo que una relación laboral anterior al sistema ya había acumulado al día del corte de la carga inicial
 * (`docs/modulos/diseno-planilla.md` §5.22, §8 y §23.7.5): base para aguinaldo, Bono 14 y vacaciones del finiquito, y las
 * provisiones y el ISR que la empresa ya traía. Una sola fila por relación. La localidad y el grupo son copia de los de
 * la relación (alcance) y los mantiene el repositorio; se borra con su relación.
 */
export const saldosIniciales = esquemaPlanilla.table(
  'saldos_iniciales',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    trabajadorId: uuid().notNull(),
    relacionId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid(),
    /** El día anterior a la fecha de inicio de la empresa. */
    fechaDeCorte: date({ mode: 'string' }).notNull(),
    ordinarioDesdeDic: dinero(),
    ordinarioDesdeJul: dinero(),
    promedioUltimos6Meses: dinero(),
    diasDeVacacionesPendientes: numeric({ precision: 5, scale: 2 }).notNull().default('0'),
    /** Días del año de servicio en curso al corte ya gozados por adelantado; nulo, ninguno (GOCE-0). */
    diasGozadosACuenta: numeric({ precision: 5, scale: 2 }),
    /** Días suspendidos desde el 1 de diciembre y desde el 1 de julio hasta el corte; nulo es sin declarar (PL-20a). */
    diasSuspendidosDesdeDic: numeric({ precision: 5, scale: 2 }),
    diasSuspendidosDesdeJul: numeric({ precision: 5, scale: 2 }),
    provisionAguinaldo: dinero(),
    provisionBono14: dinero(),
    provisionVacaciones: dinero(),
    provisionIndemnizacion: dinero(),
    isrRetenidoEnElAnio: dinero(),
    aguinaldoPagadoDelPeriodo: dinero(),
    bono14PagadoDelPeriodo: dinero(),
    promedioDiarioDeVacaciones: dinero(),
    aguinaldoPendientePeriodoAnterior: dinero(),
    bono14PendientePeriodoAnterior: dinero(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    ...llavesDeSaldoInicial(t),
    ...reglasDeSaldoInicial(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcanceOpcional(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
