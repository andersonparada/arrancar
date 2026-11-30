import type { SeccionDeEstado } from './estado.js';

export interface FilaDeCambiosEnElPatrimonio {
  clave: string;
  nombre: string;
  inicialCentavos: number;
  variacionCentavos: number;
  finalCentavos: number;
}

export interface CambiosEnElPatrimonio {
  filas: FilaDeCambiosEnElPatrimonio[];
  inicialCentavos: number;
  variacionCentavos: number;
  finalCentavos: number;
}

/**
 * El estado de cambios en el patrimonio de un ejercicio: lo que había en cada rubro al empezar (el patrimonio del
 * balance al día anterior) y al terminar, con la variación entre los dos. Al pasar de un año al otro, el resultado del
 * ejercicio anterior sin cerrar se lee como baja en «Resultado del ejercicio» y alta en «Resultados acumulados».
 */
export function armarCambiosEnElPatrimonio(inicial: SeccionDeEstado, final: SeccionDeEstado): CambiosEnElPatrimonio {
  const filas = final.filas.map((fila) => {
    const antes = inicial.filas.find((f) => f.clave === fila.clave)?.importeCentavos ?? 0;
    return {
      clave: fila.clave,
      nombre: fila.nombre,
      inicialCentavos: antes,
      variacionCentavos: fila.importeCentavos - antes,
      finalCentavos: fila.importeCentavos,
    };
  });
  return {
    filas,
    inicialCentavos: inicial.totalCentavos,
    variacionCentavos: final.totalCentavos - inicial.totalCentavos,
    finalCentavos: final.totalCentavos,
  };
}
