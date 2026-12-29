import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** En preparación hasta que existan las pantallas (PRES-A3): no se ofrecen a ningún rol. */
export const PERMISOS_DE_PRESUPUESTOS: DefinicionPermiso[] = [
  { clave: 'presupuestos.rubros.ver', descripcion: 'Ver rubros de presupuesto' },
  { clave: 'presupuestos.rubros.crear', descripcion: 'Registrar rubros de presupuesto' },
  { clave: 'presupuestos.rubros.editar', descripcion: 'Editar, inactivar y reactivar rubros y elegir sus cuentas' },
  { clave: 'presupuestos.rubros.importar', descripcion: 'Importar rubros de presupuesto desde Excel' },
  { clave: 'presupuestos.rubros.exportar', descripcion: 'Exportar rubros de presupuesto a Excel' },
].map((permiso) => ({ ...permiso, enPreparacion: true }));
