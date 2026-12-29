/** El rastro de las recetas lleva sueldos y gas: solo lo ve quien ve costos (`PRODUCCION.md` §12). */
export const RECURSOS_SENSIBLES_DE_PRODUCCION = [
  { recurso: 'produccion.recetas', permisoParaVer: 'produccion.costos.ver' },
];
