/**
 * La labor guarda la gente que la hizo y el costo de la planilla, lo que se pagó: su rastro solo lo ve quien ve costos
 * (`diseno-dia-de-la-cuadrilla.md` §10.2 y §13).
 */
export const RECURSOS_SENSIBLES_DE_CULTIVOS = [
  { recurso: 'cultivos.labores', permisoParaVer: 'cultivos.costos.ver' },
  { recurso: 'cultivos.costos-de-planilla', permisoParaVer: 'cultivos.costos.ver' },
  { recurso: 'cultivos.compras-ya-contadas', permisoParaVer: 'cultivos.costos.ver' },
];
