import type { BaseDeEventoDeCultivos } from './cultivos.contratos.js';

/**
 * Eventos del cierre de los ciclos y del paso de las plantaciones a producción (`docs/modulos/diseno-cultivos.md` §9.2,
 * paso CU-8). Contabilidad los escuchará en CU-CT. Dinero en centavos enteros.
 */

/** Lo que dicen los eventos del cierre y la reapertura de un ciclo (los montos llevan signo). */
export interface DatosDeCierreDeCiclo extends BaseDeEventoDeCultivos {
  cierreId: string;
  /** El saldo que dejaba el ciclo: costo real menos lo provisional ya cosechado y menos las pérdidas. */
  diferenciaCentavos: number;
  /** Lo que fue a Inventarios como costo adicional (positivo) o rebaja de costo (negativo). */
  ajustadoCentavos: number;
  absorbidoCentavos: number;
  aResultadosCentavos: number;
  /** Lo que no se pudo cargar a las entradas sin pasar de su valor neto: Contabilidad lo trata como deterioro. */
  deterioroCentavos: number;
  /** Los documentos del ajuste en Inventarios (el costo adicional y la rebaja, si hubo). */
  documentosDeInventarioIds: string[];
}

/** La formación de una plantación terminó: su costo pasó a Activos fijos. */
export interface DatosDePlantacionEnProduccion extends BaseDeEventoDeCultivos {
  plantacionId: string;
  activoFijoId: string;
  claseDeActivoId: string | null;
  montoCentavos: number;
}

/** Una plantación se retiró y su activo se dio de baja. */
export interface DatosDePlantacionRetirada extends BaseDeEventoDeCultivos {
  plantacionId: string;
  activoFijoId: string;
  causa: string;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** El ciclo se cerró: su diferencia se liquidó y fue a Inventarios. */
    'cultivos.ciclo_cerrado': DatosDeCierreDeCiclo;
    /** Se reabrió el ciclo: compensa a `ciclo_cerrado`. */
    'cultivos.ciclo_reabierto': DatosDeCierreDeCiclo;
    /** La plantación pasó a producción y su costo acumulado a Activos fijos. */
    'cultivos.plantacion_en_produccion': DatosDePlantacionEnProduccion;
    /** Se deshizo el paso a producción: compensa a `plantacion_en_produccion`. */
    'cultivos.inicio_de_produccion_anulado': DatosDePlantacionEnProduccion;
    /** Se retiró la plantación (renovación, zoca, plaga). */
    'cultivos.plantacion_retirada': DatosDePlantacionRetirada;
  }
}
