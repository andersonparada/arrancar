import type { DefinicionRecursoSensible } from '../core/modulos-sistema/definicion-modulo.js';

/** Los recursos de auditoría de Planilla cuyo contenido solo ve quien tiene el permiso indicado (`DefinicionRecursoSensible`). */
export const RECURSOS_SENSIBLES_DE_PLANILLA: readonly DefinicionRecursoSensible[] = [
  { recurso: 'planilla.puestos', permisoParaVer: 'planilla.montos.ver' },
  { recurso: 'planilla.precios-de-labor', permisoParaVer: 'planilla.precios-de-labor.ver' },
  // Las cuadrillas de contratista llevan lo pactado.
  { recurso: 'planilla.cuadrillas', permisoParaVer: 'planilla.montos.ver' },
  { recurso: 'planilla.condiciones', permisoParaVer: 'planilla.montos.ver' },
  // El rastro del trabajador lleva las condiciones con salario y valores; la cuenta ya va enmascarada.
  { recurso: 'planilla.trabajadores', permisoParaVer: 'planilla.montos.ver' },
  // Las planillas llevan totales y las novedades de monto, su importe.
  { recurso: 'planilla.planillas', permisoParaVer: 'planilla.montos.ver' },
  { recurso: 'planilla.novedades', permisoParaVer: 'planilla.montos.ver' },
  { recurso: 'planilla.pagos', permisoParaVer: 'planilla.montos.ver' },
  { recurso: 'planilla.retiros', permisoParaVer: 'planilla.montos.ver' },
  // Su rastro dice de qué órdenes judiciales salió el dinero y quién lo entregó.
  { recurso: 'planilla.pagos-de-retenciones', permisoParaVer: 'planilla.embargos.ver' },
  // Un embargo revela litigios de la persona: su rastro solo lo ve quien ve embargos (P-14).
  { recurso: 'planilla.descuentos', permisoParaVer: 'planilla.embargos.ver' },
  // Que exista una autorización ya revela un litigio.
  {
    recurso: 'planilla.autorizaciones-de-embargos',
    permisoParaVer: 'planilla.embargos.ver',
    ocultarExistencia: true,
  },
  // Cifras de toda la empresa: además del permiso, el alcance de la declaración (PL-10d).
  { recurso: 'planilla.declaraciones', permisoParaVer: 'planilla.montos.ver', exigeVerTodo: true },
  { recurso: 'planilla.isr-retenido', permisoParaVer: 'planilla.montos.ver', exigeVerTodo: true },
  { recurso: 'planilla.saldos-iniciales', permisoParaVer: 'planilla.montos.ver' },
  // Dato de salud (PL-EL): sin el permiso no se ve ni el contenido, ni el motivo, ni que existan entradas.
  {
    recurso: 'planilla.embarazo-y-lactancia',
    permisoParaVer: 'planilla.embarazo-y-lactancia.ver',
    ocultarExistencia: true,
  },
];
