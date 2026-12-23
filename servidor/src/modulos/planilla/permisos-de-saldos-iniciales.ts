import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

export const permisosDeSaldosIniciales: DefinicionPermiso[] = [
  {
    clave: 'planilla.saldos-iniciales.ver',
    descripcion: 'Ver los saldos iniciales de planilla (también pide ver montos)',
  },
  {
    clave: 'planilla.saldos-iniciales.crear',
    descripcion: 'Cargar saldos iniciales de planilla con la carga abierta (también pide ver montos)',
  },
  {
    clave: 'planilla.saldos-iniciales.editar',
    descripcion: 'Corregir saldos iniciales de planilla con la carga abierta (también pide ver montos)',
  },
  {
    clave: 'planilla.saldos-iniciales.eliminar',
    descripcion: 'Eliminar saldos iniciales de planilla con la carga abierta (también pide ver montos)',
  },
  {
    clave: 'planilla.saldos-iniciales.importar',
    descripcion: 'Importar saldos iniciales de planilla desde Excel (también pide ver montos)',
  },
  {
    clave: 'planilla.saldos-iniciales.exportar',
    descripcion: 'Exportar saldos iniciales de planilla a Excel (también pide ver montos)',
  },
];
