/** El rastro de las recetas y de los lotes lleva sueldos, gas y costos: solo lo ve quien ve costos (`PRODUCCION.md` §12). */
export const RECURSOS_SENSIBLES_DE_PRODUCCION = [
  { recurso: 'produccion.recetas', permisoParaVer: 'produccion.costos.ver' },
  { recurso: 'produccion.ordenes', permisoParaVer: 'produccion.costos.ver' },
  { recurso: 'produccion.costos', permisoParaVer: 'produccion.costos.ver' },
  { recurso: 'produccion.correcciones-de-peso', permisoParaVer: 'produccion.costos.ver' },
];
