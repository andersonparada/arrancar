import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

export const PERMISOS_DE_PRESUPUESTOS: DefinicionPermiso[] = [
  { clave: 'presupuestos.rubros.ver', descripcion: 'Ver rubros de presupuesto' },
  { clave: 'presupuestos.rubros.crear', descripcion: 'Registrar rubros de presupuesto' },
  { clave: 'presupuestos.rubros.editar', descripcion: 'Editar, inactivar y reactivar rubros de presupuesto' },
  { clave: 'presupuestos.rubros.importar', descripcion: 'Importar rubros de presupuesto desde Excel' },
  { clave: 'presupuestos.rubros.exportar', descripcion: 'Exportar rubros de presupuesto a Excel' },
  { clave: 'presupuestos.presupuestos.ver', descripcion: 'Ver presupuestos', reservado: true },
  { clave: 'presupuestos.presupuestos.crear', descripcion: 'Registrar y copiar presupuestos' },
  { clave: 'presupuestos.presupuestos.editar', descripcion: 'Editar presupuestos en borrador y sus renglones' },
  { clave: 'presupuestos.presupuestos.eliminar', descripcion: 'Eliminar presupuestos en borrador' },
  {
    clave: 'presupuestos.presupuestos.aprobar',
    descripcion: 'Aprobar presupuestos y ampliar, reducir o trasladar lo aprobado',
  },
  { clave: 'presupuestos.presupuestos.importar', descripcion: 'Importar renglones de presupuesto desde Excel' },
  { clave: 'presupuestos.presupuestos.exportar', descripcion: 'Exportar presupuestos a Excel', reservado: true },
  { clave: 'presupuestos.dinero.ver', descripcion: 'Ver el dinero por mes', reservado: true },
  {
    clave: 'presupuestos.dinero.editar',
    descripcion: 'Marcar lo previsto del dinero por mes y cambiar los impuestos calculados',
  },
  { clave: 'presupuestos.dinero.exportar', descripcion: 'Exportar el dinero por mes a Excel', reservado: true },
];
