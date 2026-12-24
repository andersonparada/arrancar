import { boolean, date, numeric, smallint, text, unique, uuid } from 'drizzle-orm/pg-core';
import { politicaPorAlcance } from '../../../core/base-datos/alcance.js';
import {
  autoria,
  deLaTransaccion,
  idPrimario,
  marcasDeTiempo,
  politicaPorEmpresa,
} from '../../../core/base-datos/columnas.js';
import { cuentas } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { ALCANCE_DE_LOCALIDADES } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type {
  CausaDelCierre,
  ClaseDeDescuento,
  DineroDeLaCaja,
  EstadoDeDescuento,
  FormaDeDescuento,
  FormaDePagoDeAnticipo,
  MedidaEnLaLiquidacion,
  SubtipoDeDeuda,
  TipoDeConstancia,
} from '../../dominio/datos-de-descuento.js';
import { ALCANCE_DE_GRUPOS } from './alcance-de-grupos.js';
import { reglasDeAnulacionPorError } from './descuentos-anulados-por-error.restricciones.js';
import { reglasDeConstanciaYPlan } from './descuentos-programados.constancias.js';
import { reglasDeLaLiquidacion } from './descuentos-en-la-liquidacion.restricciones.js';
import { indicesDeDescuento, reglasDeDescuento } from './descuentos-programados.restricciones.js';
import { llavesDeDescuento } from './descuentos-programados.llaves.js';
import { esquemaPlanilla } from './esquema-planilla.tablas.js';

/**
 * Lo que se descuenta de un trabajador en cada planilla hasta cubrir un total o un plazo: embargos judiciales,
 * anticipos de salario, préstamos de terceros, cuotas sindicales y otros descuentos voluntarios
 * (`docs/modulos/diseno-planilla.md` §5.18 y §23.3). El saldo no se guarda: es el monto total menos lo descontado en
 * planillas aprobadas. La localidad y el grupo son los de la condición de la persona al crearlo (alcance). Un anticipo
 * guarda también cómo se pagó (el movimiento de Bancos o quien entregó el efectivo).
 */
export const descuentosProgramados = esquemaPlanilla.table(
  'descuentos_programados',
  {
    id: idPrimario(),
    empresaId: uuid()
      .notNull()
      .references(() => empresas.id, { onDelete: 'cascade' }),
    /** La pone la transacción; solo sirve para la llave al tercero beneficiario de la misma cuenta (S11). */
    cuentaId: uuid()
      .notNull()
      .default(deLaTransaccion.cuenta())
      .references(() => cuentas.id, { onDelete: 'cascade' }),
    trabajadorId: uuid().notNull(),
    localidadId: uuid().notNull(),
    grupoDePagoId: uuid().notNull(),
    conceptoId: uuid().notNull(),
    clase: text().$type<ClaseDeDescuento>().notNull(),
    forma: text().$type<FormaDeDescuento>().notNull(),
    cuota: numeric({ precision: 14, scale: 2 }),
    porcentaje: numeric({ precision: 7, scale: 4 }),
    montoTotal: numeric({ precision: 14, scale: 2 }),
    fechaDeInicio: date({ mode: 'string' }).notNull(),
    juzgado: text(),
    expediente: text(),
    fechaDeNotificacion: date({ mode: 'string' }),
    beneficiarioTerceroId: uuid(),
    /** Solo en `deuda_con_el_patrono`, donde es obligatorio (§37.3). */
    subtipoDeDeuda: text().$type<SubtipoDeDeuda>(),
    constanciaTipo: text().$type<TipoDeConstancia>(),
    /** Número del vale, pagaré o documento de venta, o del expediente de la sentencia. */
    constanciaNumero: text(),
    constanciaFecha: date({ mode: 'string' }),
    /** El archivo escaneado de la constancia (opcional). */
    constanciaArchivoId: uuid(),
    autorizacionEscrita: boolean().notNull().default(false),
    alcanzaAguinaldoYBono14: boolean().notNull().default(false),
    incluyeBonificacion: boolean().notNull().default(false),
    alimentosAtrasadosDesde: date({ mode: 'string' }),
    estado: text().$type<EstadoDeDescuento>().notNull().default('vigente'),
    motivo: text(),
    /** La planilla aprobada que lo terminó al cubrir su monto total o, en un embargo, al aprobarse el finiquito con `al_terminar_la_relacion = terminar`; al anularla vuelve a vigente. */
    cubiertoEnPlanillaId: uuid(),
    /**
     * Por qué se cerró (terminado o anulado): llena si y solo si está cerrado, y solo la fijan las transiciones de estado
     * (§37.14). La única fuente para reabrir un descuento.
     */
    causaDelCierre: text().$type<CausaDelCierre>(),
    /** La resolución con que se terminó a mano un embargo; no cambia después del cierre. */
    resolucionDeCierreId: uuid(),
    /** El abono que lo cerró, si la causa es `abono`. */
    abonoQueCerroId: uuid(),
    formaDePago: text().$type<FormaDePagoDeAnticipo>(),
    movimientoId: uuid(),
    pagador: text(),
    /** El usuario que pagó el anticipo (separación de funciones, §31.3). */
    pagadoPor: uuid(),
    fechaDePago: date({ mode: 'string' }),
    /** Cómo se mide la orden en el finiquito (PL-8f); obligatoria en los embargos y sin valor propuesto. */
    enLaLiquidacion: text().$type<MedidaEnLaLiquidacion>(),
    /** Lo que la orden manda retener de la liquidación; solo con `monto_ordenado`. */
    montoEnLaLiquidacion: numeric({ precision: 14, scale: 2 }),
    /** La orden de alimentos alcanza la indemnización (CT art. 82 en relación con el 97). */
    alcanzaIndemnizacion: boolean().notNull().default(false),
    /** La foto de `planilla.anticipos.periodos_minimos` al crear el anticipo o la deuda por daños (§37.19). */
    periodosMinimosDelPlan: smallint(),
    /**
     * Solo en un anticipo ya entregado que se cargó por Excel como saldo inicial: cuándo se entregó de verdad. Marca que
     * no publica salida de dinero (§37.23, punto 1).
     */
    fechaDeEntregaAnterior: date({ mode: 'string' }),
    /** El número o la fecha del vale de esa entrega anterior, si se anotó. */
    valeDeEntregaAnterior: text(),
    /** Se anuló porque se registró mal: no es condonación (§37.20). */
    anuladoPorError: boolean().notNull().default(false),
    /** La fecha con que se anuló (la de su evento contable): obligatoria en un anulado e inmutable (§37.29, 10). */
    fechaDeAnulacion: date({ mode: 'string' }),
    /** Quién lo anuló (para el reporte de «la misma persona»). */
    anuladoPor: uuid(),
    /** En un anticipo anulado por error sin Bancos ni retiro, si el dinero salió de la caja. */
    dineroDeLaCaja: text().$type<DineroDeLaCaja>(),
    /** El anticipo correcto, cuando el dinero salió a otra persona. */
    corregidoEnDescuentoId: uuid(),
    ...marcasDeTiempo,
    ...autoria,
  },
  (t) => [
    unique('descuentos_id_empresa_unico').on(t.id, t.empresaId),
    /** La llave de los abonos y reintegros: les permite seguir al descuento si cambia de localidad o de grupo (§37.4). */
    unique('descuentos_alcance_unico').on(t.id, t.localidadId, t.grupoDePagoId, t.empresaId),
    ...llavesDeDescuento(t),
    ...indicesDeDescuento(t),
    ...reglasDeDescuento(t),
    ...reglasDeLaLiquidacion(t),
    ...reglasDeConstanciaYPlan(t),
    ...reglasDeAnulacionPorError(t),
    politicaPorEmpresa(),
    politicaPorAlcance(ALCANCE_DE_LOCALIDADES, 'localidad_id'),
    politicaPorAlcance(ALCANCE_DE_GRUPOS, 'grupo_de_pago_id'),
  ],
);
