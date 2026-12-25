import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

export const PERMISOS_DE_PLANTACIONES: DefinicionPermiso[] = [
  { clave: 'cultivos.plantaciones.ver', descripcion: 'Ver plantaciones' },
  { clave: 'cultivos.plantaciones.crear', descripcion: 'Registrar plantaciones (abre su ciclo de formación)' },
  { clave: 'cultivos.plantaciones.editar', descripcion: 'Editar los datos descriptivos de las plantaciones' },
  {
    clave: 'cultivos.plantaciones.eliminar',
    descripcion: 'Eliminar plantaciones en formación que no tienen movimientos',
  },
  { clave: 'cultivos.plantaciones.importar', descripcion: 'Importar plantaciones desde Excel' },
  { clave: 'cultivos.plantaciones.exportar', descripcion: 'Exportar plantaciones a Excel' },
  {
    clave: 'cultivos.plantaciones.iniciar-produccion',
    descripcion: 'Pasar una plantación a producción (su costo pasa a Activos fijos) y deshacerlo',
    requiereModulo: 'activos-fijos',
  },
  {
    clave: 'cultivos.plantaciones.retirar',
    descripcion: 'Retirar plantaciones (renovación, zoca, plaga)',
    requiereModulo: 'activos-fijos',
  },
];
