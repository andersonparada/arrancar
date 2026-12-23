import type { BaseDeEventoDeCultivos } from './cultivos.contratos.js';
import type { PorSalida, PoliticaDelCostoEnEvento } from './inventarios-costos.contratos.js';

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

/** Una entrada de la cosecha a la que el cierre le cambió el costo o le tocó deterioro. */
export interface EntradaDelCierre {
  movimientoDeEntradaId: string;
  /** El costo adicional o la rebaja que la ajustó; nulo si solo lleva deterioro. */
  documentoDeAjusteId: string | null;
  /** El del movimiento de valor: a esa cuenta de inventario va lo absorbido. */
  tipoDeInventario: string;
  /** El tipo con que entró: el de lo que no tiene salida. */
  tipoDeLaEntrada: string;
  absorbidoCentavos: number;
  sinSalidaCentavos: number;
  /** El deterioro de lo que sigue en bodega. */
  deterioroCentavos: number;
}

/** Una salida ya hecha de esa entrada: su destino, y lo que le toca del ajuste (`montoCentavos`) y del deterioro. */
export type SalidaDelCierre = PorSalida & { movimientoDeEntradaId: string; deterioroCentavos: number };

/**
 * A qué corresponde cada centavo del cierre (versión 2 de `ciclo_cerrado`): la suma de lo absorbido es
 * `absorbidoCentavos`, la de las salidas y lo sin salida es `aResultadosCentavos` y, con entradas, la de los dos deterioros
 * es `deterioroCentavos`. Vacías si no hubo entradas que ajustar. Viajan solo en el evento: pueden nombrar salidas de
 * bodegas que quien cierra no ve.
 */
export interface DesgloseDelCierre {
  entradas: EntradaDelCierre[];
  salidas: SalidaDelCierre[];
}

/** `ciclo_cerrado`; los campos de la versión 2 faltan en la anterior. */
export type DatosDeCicloCerrado = DatosDeCierreDeCiclo & PoliticaDelCostoEnEvento & Partial<DesgloseDelCierre>;

/** `ciclo_reabierto` no repite el desglose: la partida contraria se arma con lo que el cierre asentó. */
export type DatosDeCicloReabierto = DatosDeCierreDeCiclo & PoliticaDelCostoEnEvento;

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

/**
 * El ajuste de la renta en especie en porcentaje al cerrar el ciclo (§5.11, regla 3). Con `montoCentavos` positivo se
 * devenga lo que faltaba (Debe «en proceso», Haber `renta_en_especie_por_pagar`); negativo, se revierte lo de más.
 */
export interface DatosDeAjusteDeRenta extends BaseDeEventoDeCultivos {
  ajusteId: string;
  contratoId: string;
  articuloId: string;
  /** La contraparte del contrato; nulo en la anulación, que reversa la partida. */
  arrendadorTerceroId: string | null;
  cantidad: string;
  montoCentavos: number;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** El cierre ajustó la renta en especie de un contrato (con signo); sale antes que `ciclo_cerrado`. */
    'cultivos.renta_ajustada_al_cerrar': DatosDeAjusteDeRenta;
    /** La reapertura revirtió ese ajuste: compensa a `renta_ajustada_al_cerrar`. */
    'cultivos.ajuste_de_renta_anulado': DatosDeAjusteDeRenta;
    /** El ciclo se cerró: su diferencia se liquidó y fue a Inventarios. */
    'cultivos.ciclo_cerrado': DatosDeCicloCerrado;
    /** Se reabrió el ciclo: compensa a `ciclo_cerrado`. */
    'cultivos.ciclo_reabierto': DatosDeCicloReabierto;
    /** La plantación pasó a producción y su costo acumulado a Activos fijos. */
    'cultivos.plantacion_en_produccion': DatosDePlantacionEnProduccion;
    /** Se deshizo el paso a producción: compensa a `plantacion_en_produccion`. */
    'cultivos.inicio_de_produccion_anulado': DatosDePlantacionEnProduccion;
    /** Se retiró la plantación (renovación, zoca, plaga). */
    'cultivos.plantacion_retirada': DatosDePlantacionRetirada;
  }
}
