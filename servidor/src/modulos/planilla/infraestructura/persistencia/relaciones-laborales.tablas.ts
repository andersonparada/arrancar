import { boolean, date, foreignKey, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance, politicaPorAlcanceOpcional } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { TipoDeContrato } from '../../dominio/datos-de-puesto.js';
import type { CausaDeFin, ModalidadDelPlazo } from '../../dominio/datos-de-relacion.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { reglasDeRelacion } from './relaciones-laborales.restricciones.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

/**
 * Cada vez que una persona trabaja para la empresa (`docs/modulos/diseno-planilla.md` §5.9): reingresar es otra
 * relación. Una persona no tiene dos relaciones traslapadas (exclusión en la migración `--custom`). La localidad y el
 * grupo de pago son copia de los del trabajador para el alcance; los mantiene el caso de uso.
 */
export const relacionesLaborales = esquemaPlanilla.table(
  'relaciones_laborales',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    trabajadorId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid(),
    fechaDeInicio: date({ mode: 'string' }).notNull(),
    /** De dónde corre la antigüedad (§23.7.4); nunca es posterior al inicio. */
    antiguedadDesde: date({ mode: 'string' }).notNull(),
    fechaDeFin: date({ mode: 'string' }),
    tipoDeContrato: text().$type<TipoDeContrato>().notNull(),
    /** Obligatoria con plazo fijo; nula con los otros dos tipos (CT art. 25). */
    modalidadDelPlazo: text().$type<ModalidadDelPlazo>(),
    /** Obligatoria con la modalidad `hecho` (10 a 300 letras); nula en las demás. */
    descripcionDelHecho: text(),
    /** Obligatoria con plazo fijo u obra determinada; nula con indefinido (D22-9). */
    fechaDeFinEstimada: date({ mode: 'string' }),
    contratoEscrito: boolean().notNull().default(false),
    /** Obligatoria con contrato escrito; de ella corren los 15 días para enviarlo a la DGT (CT art. 28). */
    fechaDeCelebracion: date({ mode: 'string' }),
    fechaDeEnvioADgt: date({ mode: 'string' }),
    /** La constancia del art. 27 del contrato verbal. */
    constanciaVerbalEntregadaEn: date({ mode: 'string' }),
    inicioCorregidoEn: date({ mode: 'string' }),
    causaDeFin: text().$type<CausaDeFin>(),
    /** Solo con renuncia o mutuo acuerdo: cuándo se ratificó ante la Inspección General de Trabajo, y el número de acta (los dos o ninguno). */
    renunciaRatificadaEn: date({ mode: 'string' }),
    actaDeRatificacion: text(),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('relaciones_laborales_id_empresa_unico').on(t.id, t.empresaId),
    // Blanco de las llaves compuestas de `saldos_iniciales`: la copia de persona, localidad y grupo no se desvía.
    unique('relaciones_laborales_id_ubicacion_unico').on(t.id, t.empresaId, t.trabajadorId, t.localidadId),
    unique('relaciones_laborales_id_grupo_unico').on(t.id, t.empresaId, t.grupoDePagoId),
    foreignKey({
      name: 'relaciones_laborales_trabajador_fk',
      columns: [t.trabajadorId, t.empresaId],
      foreignColumns: [trabajadores.id, trabajadores.empresaId],
    }),
    ...reglasDeRelacion(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcanceOpcional(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
