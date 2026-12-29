import type { DetalleDeComision } from '../../dominio/comision-de-novedad.js';
import { boolean, date, jsonb, numeric, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import { autoria, idPrimario, marcasDeTiempo, politicaPorEmpresa } from '../../../core/base-datos/columnas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type {
  ClaseDeNovedad,
  EstadoDeNovedad,
  MotivoDeAusencia,
  OrigenDeNovedad,
  PagoDeVacaciones,
} from '../../dominio/datos-de-novedad.js';
import type { HojaDelGoce } from '../../aplicacion/dto/constancia-de-vacaciones.dto.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';
import { llavesDeNovedad } from './novedades.llaves.js';
import { indicesDeNovedad, reglasDeNovedad } from './novedades.restricciones.js';

/**
 * Lo que pasó con un trabajador en una fecha y cambia lo que cobra (`docs/modulos/diseno-planilla.md` §3.8 y §5.14):
 * ausencias, días laborados, horas, unidades de destajo o un monto único. La localidad y el grupo son los de su
 * condición vigente ese día (alcance). La planilla que la calcula la toma (`planilla_id`); aprobada, ya no se edita
 * (disparador). Lo que llega de otro módulo lleva su documento de origen y no se repite. Las de cuadrilla nacen del
 * reparto de una jornada (`documento_de_origen_id`) y apuntan a su asistente.
 */
export const novedades = esquemaPlanilla.table(
  'novedades',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    trabajadorId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    fecha: date({ mode: 'string' }).notNull(),
    clase: text().$type<ClaseDeNovedad>().notNull(),
    motivoDeAusencia: text().$type<MotivoDeAusencia>(),
    /** Solo en el goce de vacaciones (motivo `vacaciones`): lo que resta del derecho y cómo se paga. */
    diasHabiles: numeric({ precision: 5, scale: 2 }),
    pagoDeVacaciones: text().$type<PagoDeVacaciones>(),
    /** Solo en el goce: lo que dice su constancia, fijado al registrarlo. No va en la entidad ni en el DTO. */
    constanciaDeVacaciones: jsonb().$type<HojaDelGoce>(),
    conceptoId: uuid(),
    /** Dos decimales; los días que nacen de El día de la cuadrilla, hasta cuatro (un disparador lo ajusta). */
    cantidad: numeric(),
    monto: numeric({ precision: 14, scale: 2 }),
    /** Del aguinaldo o Bono 14 que paga una novedad de monto (primer día del período): lo pagado a mano cuenta en el finiquito. */
    periodoDePrestacion: date({ mode: 'string' }),
    /** Con un monto de comisión: bruta, devoluciones, mes ganado y si es por venta o cobro (PL-COM). */
    comision: jsonb().$type<DetalleDeComision>(),
    origen: text().$type<OrigenDeNovedad>().notNull().default('manual'),
    moduloDeOrigen: text(),
    documentoDeOrigenId: uuid(),
    /** La fila del reparto de la que salió (solo las de cuadrilla, §39.6). */
    asistenteId: uuid(),
    /** Precio copiado al guardar el día de la cuadrilla (PL-DIA); con valor, manda sobre el pactado. */
    precio: numeric({ precision: 14, scale: 4 }),
    parteDelDia: numeric({ precision: 5, scale: 4 }),
    /** Parte del día que se debe aunque no se trabajara, porque la cortó la empresa. */
    parteGarantizada: numeric({ precision: 5, scale: 4 }),
    /** La asistencia del día de la que nació. */
    asistenciaDelDiaId: uuid(),
    /** «Descansó otro día de esa semana»: la fecha en que descansó; con ella, este día es común (BONI-1). */
    descansoMovidoA: date({ mode: 'string' }),
    /** Del destajo que se pasó a recargo: lo que se produjo y su unidad, para que el recibo diga las cajas. */
    producido: numeric({ precision: 12, scale: 2 }),
    unidadProducida: text(),
    /**
     * En las horas con recargo: los días comunes que se anularon para anotarlas (vacío si no anuló ninguno). Nulo en lo
     * anotado antes de guardarlo: no se adivina (QA-17).
     */
    comunesAnuladas: uuid().array(),
    /** La mañana que «Pagar con recargo» volvió a anotar como común en un medio asueto. */
    mananaAgregadaId: uuid(),
    /**
     * En un monto de salario extraordinario de un medio asueto: lo que se respondió a «¿es el recargo de la tarde?». Nulo
     * mientras nadie lo diga; va con ese monto, así que otro monto vuelve a preguntar.
     */
    esRecargoDeLaTarde: boolean(),
    /** La planilla que la tomó al calcular; nula mientras nadie la usa. */
    planillaId: uuid(),
    estado: text().$type<EstadoDeNovedad>().notNull().default('vigente'),
    observaciones: text(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('novedades_id_empresa_unico').on(t.id, t.empresaId),
    ...llavesDeNovedad(t),
    ...indicesDeNovedad(t),
    ...reglasDeNovedad(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
