import type { PermisosDeSoporte } from '../core/modulos-sistema/definicion-modulo.js';

/** Qué puede escribir soporte (el superacceso) en este módulo; lo demás le toca a la empresa. */
export const permisosDeSoporte: PermisosDeSoporte = {
  configura: {
    'cultivos.rubros': ['crear', 'editar', 'eliminar', 'importar'],
    'cultivos.tipos-de-labor': ['crear', 'editar', 'eliminar', 'importar'],
    'cultivos.jornaleros': ['crear', 'editar', 'eliminar', 'importar'],
    'cultivos.cultivos': ['crear', 'editar', 'eliminar', 'importar'],
    'cultivos.datos-de-insumos': ['editar', 'importar'],
    'cultivos.plantaciones': ['crear', 'editar', 'eliminar', 'importar'],
    'cultivos.ciclos': ['crear', 'eliminar', 'importar'],
  },
  soloEmpresa: {
    'cultivos.plantaciones': ['iniciar-produccion', 'retirar'],
    'cultivos.ciclos': ['editar', 'anular', 'cargar-saldo-inicial', 'cerrar', 'reabrir', 'dividir'],
    'cultivos.labores': ['crear', 'anular', 'cambiar-tarifa'],
    'cultivos.aplicaciones': ['crear', 'anular'],
    'cultivos.asignaciones': ['crear', 'anular'],
    'cultivos.repartos': ['crear', 'anular'],
    'cultivos.cosechas': ['crear', 'anular'],
    'cultivos.perdidas': ['crear', 'anular'],
    'cultivos.cargos-por-depreciacion': ['crear', 'anular'],
  },
};
