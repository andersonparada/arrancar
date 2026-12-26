import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    'planilla.parametros': ['gestionar'],
    'planilla.datos-patronales': ['editar'],
    'planilla.conceptos': ['crear', 'editar', 'eliminar', 'importar', 'ajustar-afectaciones'],
    'planilla.fiestas-locales': ['crear', 'editar', 'eliminar', 'importar'],
    'planilla.asuetos-de-empresa': ['crear', 'editar', 'eliminar', 'importar'],
    'planilla.puestos': ['crear', 'editar', 'eliminar', 'importar'],
    'planilla.grupos-de-pago': ['crear', 'editar', 'eliminar', 'ver-todos', 'asignar', 'importar'],
    'planilla.saldos-iniciales': ['crear', 'editar', 'eliminar', 'importar'],
    'planilla.cuadrillas': ['crear', 'eliminar', 'importar'],
    'planilla.labores': ['crear', 'editar', 'eliminar'],
  },
  soloEmpresa: {
    'planilla.puestos': ['aplicar'],
    'planilla.trabajadores': ['crear', 'editar', 'eliminar', 'importar', 'cuenta-bancaria'],
    'planilla.planillas': ['crear', 'calcular', 'ajustar-linea', 'aprobar', 'anular'],
    'planilla.novedades': ['crear', 'importar'],
    'planilla.pagos': ['pagar', 'anular'],
    'planilla.declaraciones': ['preparar', 'presentar', 'pagar', 'anular'],
    'planilla.descuentos': ['crear', 'editar', 'anular', 'importar', 'reintegrar', 'pagar_reintegros'],
    'planilla.anticipos': ['pagar', 'abonar', 'condonar'],
    'planilla.embargos': ['autorizar'],
    'planilla.retenciones': ['solicitar_liberacion', 'pagar', 'anular'],
    'planilla.embarazo-y-lactancia': ['editar'],
    'planilla.cuadrillas': ['editar'],
    'planilla.jornadas-de-cuadrilla': ['crear', 'anular', 'repartir'],
    'planilla.precios-de-labor': ['crear', 'anular'],
    'planilla.horarios-cortos': ['crear', 'anular'],
    'planilla.dias-de-cuadrilla': ['crear', 'editar', 'anular'],
  },
};
