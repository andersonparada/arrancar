import { z } from 'zod';
import { definirConfiguracion, type DefinicionConfiguracion } from '../core/modulos-sistema/definicion-modulo.js';

const NIVELES = ['empresa', 'instalacion'] as const;

/**
 * Los ajustes de la aprobación y del cálculo guardado (`docs/modulos/diseno-planilla.md` §10.4, PL-6). Cada regla es el
 * valor predeterminado del diseño y cada empresa la ajusta a su manera; las que apagan un control son auditadas.
 */
export const configuracionDeAprobacion: DefinicionConfiguracion[] = [
  definirConfiguracion({
    clave: 'planilla.aprobacion.misma_persona',
    descripcion:
      'Si quien calculó la planilla, o intervino en ella, puede aprobarla (empresas de una sola persona). La planilla queda marcada.',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.aprobacion.exigir_motivo_bajo_minimo',
    descripcion: 'Si al aprobar una planilla con recibos bajo el salario mínimo hay que escribir un motivo.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.aprobacion.exigir_motivo_sin_documento',
    descripcion:
      'Si al aprobar una planilla con personas que pasaron los días permitidos sin DPI hay que escribir un motivo.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.aprobacion.exigir_motivo_dias_sin_anotar',
    descripcion:
      'Si al aprobar una planilla con días sin anotar (ni trabajo ni ausencia) hay que escribir un motivo. Apagada, se avisa igual y la lista queda en la auditoría.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.aprobacion.exigir_motivo_sin_igss',
    descripcion:
      'Si al aprobar una planilla con personas sin afiliar al IGSS, de una empresa inscrita o en trámite, hay que escribir un motivo. Apagada, se avisa igual y la lista queda en la auditoría.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.aprobacion.exigir_motivo_prestacion_de_mas',
    descripcion:
      'Si al aprobar una planilla que paga de aguinaldo o Bono 14 más de lo que corresponde a alguien (sumando lo ya pagado) hay que escribir un motivo. Apagada, la lista queda igual en la auditoría.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.aprobacion.exigir_motivo_datos_incompletos',
    descripcion:
      'Si al aprobar una planilla de Bono 14 con personas calculadas con datos incompletos (no hay recibos ni saldo inicial del período, falta su salario anterior o una planilla ordinaria, o no se han declarado sus días suspendidos) hay que escribir un motivo. Apagada, se avisa igual y la lista queda en la auditoría.',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.aprobacion.tolerancia_prestacion_de_mas',
    descripcion:
      'Qué porcentaje de lo que corresponde de aguinaldo o Bono 14 se puede pagar de más sin escribir un motivo (de 0 a 2), con mínimo de Q1.00 y máximo de Q15.00. Con 0, un centavo de más lo pide.',
    esquema: z.number().min(0).max(2).multipleOf(0.01),
    predeterminado: 1,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.aprobacion.asueto_por_venir',
    descripcion:
      'Qué pasa al aprobar una planilla que ya paga un asueto que todavía no llega: avisar, pedir un motivo o no dejar aprobarla. Las fechas y las personas quedan en la auditoría.',
    esquema: z.enum(['avisar', 'pedir_motivo', 'impedir']),
    predeterminado: 'avisar',
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.aprobacion.exigir_periodo_abierto',
    requiereModulo: 'contabilidad',
    descripcion:
      'Si aprobar o anular una planilla exige que el período contable de su fecha esté abierto en Contabilidad (cuando Contabilidad está activa).',
    esquema: z.boolean(),
    predeterminado: true,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.suspension.dias_de_la_misma_suspension',
    descripcion:
      'Cuántos días hacia atrás cuentan los pagos de suspensión sin IGSS como parte de la misma suspensión, para no pagar más meses de los que cubre la escala del artículo 67.',
    esquema: z.number().int().min(1).max(730),
    predeterminado: 120,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
  definirConfiguracion({
    clave: 'planilla.suspension.asueto_hasta_el_dia',
    descripcion:
      'Asueto dentro de una incapacidad del IGSS: hasta qué día de la incapacidad se paga. Con 1 (por omisión) solo el primero, que es del patrono; con 3 también los días de espera. Los demás asuetos dentro de una suspensión no se pagan.',
    esquema: z.number().int().min(1).max(3),
    predeterminado: 1,
    niveles: NIVELES,
    publica: false,
    auditada: true,
  }),
];
