/**
 * Eventos de Cultivos para los demás módulos (`docs/modulos/diseno-cultivos.md` §9.2; ver `core/eventos/bus-eventos.ts`).
 *
 * Cada paso suma los suyos aquí con `declare module`. CU-3 declara los de los jornales. Dinero en centavos enteros.
 */

/** Todos los eventos de Cultivos llevan la empresa, la localidad, el ciclo, su cultivo y clase, y la fecha. */
export interface BaseDeEventoDeCultivos {
  empresaId: string;
  localidadId: string;
  cicloId: string;
  cultivoId: string;
  claseDeCiclo: string;
  fecha: string;
}

/**
 * El costo de los jornales de una labor y su carga laboral. La carga se parte en prestaciones y cuotas patronales
 * porque Contabilidad las acredita a pasivos distintos (§22.1).
 */
export interface DatosDeJornales extends BaseDeEventoDeCultivos {
  laborId: string;
  montoCentavos: number;
  prestacionesCentavos: number;
  cuotasPatronalesCentavos: number;
  cargaLaboralCentavos: number;
}

/** Un insumo de la aplicación con el tipo de inventario del artículo: Contabilidad usa el inventario de ese tipo (§9.3). */
export interface RenglonDeInsumoAplicado {
  movimientoId: string;
  articuloId: string;
  tipoDeInventario: string;
  /** Lo que cargó el ciclo: el costo del renglón menos lo llevado a variación. */
  costoCentavos: number;
  /**
   * Lo que el recálculo llevó a variación con el ciclo cerrado (siempre 0 en `insumos_aplicados`). Al anular, el
   * inventario recupera `costoCentavos + variacionCentavos`: el primero acredita el gasto del ciclo y el segundo, la variación.
   */
  variacionCentavos: number;
}

/** Lo que dicen los eventos de una aplicación de insumos. */
export interface DatosDeInsumosDeAplicacion extends BaseDeEventoDeCultivos {
  aplicacionId: string;
  documentoDeInventarioId: string;
  renglones: RenglonDeInsumoAplicado[];
}

/** Inventarios recosteó un insumo aplicado; `diferenciaCentavos` lleva signo. */
export interface DatosDeInsumosRecalculados extends BaseDeEventoDeCultivos {
  aplicacionId: string;
  /** El renglón recosteado y su artículo con el tipo de inventario: Contabilidad usa el inventario de ese tipo (§9.3). */
  movimientoId: string;
  articuloId: string;
  tipoDeInventario: string;
  diferenciaCentavos: number;
  tratamiento: 'al_ciclo' | 'a_variacion';
}

/**
 * Parte de un recálculo de insumos que correspondía a un ciclo que salió de una división y ya está cerrado: el costo
 * sube en el ciclo de origen y la parte del ciclo nuevo se lleva a variación de producción agrícola (`diseno-cultivos.md`
 * §22.3). Contabilidad: Debe `variacion_de_produccion_agricola`, Haber `cultivos_en_proceso` (pendiente de validar por el
 * contador). `cicloId` es el origen de la división; `montoCentavos` lleva signo.
 */
export interface DatosDeAjusteDeDivisionAVariacion extends BaseDeEventoDeCultivos {
  ajusteId: string;
  divisionId: string;
  cicloNuevoId: string;
  tipoDeInventario: string;
  montoCentavos: number;
}

/**
 * Un costo de una compra o de un movimiento de Bancos se asignó a un ciclo o a la bolsa común de la localidad. Contabilidad
 * lo reclasifica del gasto a «en proceso» (o a la bolsa); lleva el concepto de gasto o el bancario según el origen.
 */
export interface DatosDeCostoAsignado extends Omit<BaseDeEventoDeCultivos, 'cicloId' | 'cultivoId' | 'claseDeCiclo'> {
  cicloId: string | null;
  cultivoId: string | null;
  claseDeCiclo: string | null;
  asignacionId: string;
  origen: 'linea_de_compra' | 'movimiento_bancario';
  conceptoDeGastoId: string | null;
  conceptoBancarioId: string | null;
  aBolsa: boolean;
  montoCentavos: number;
}

/** Lo que recibió un ciclo del reparto de la bolsa. */
export interface LineaDeRepartoDeEvento {
  cicloId: string;
  cultivoId: string;
  claseDeCiclo: string;
  montoCentavos: number;
}

/**
 * El reparto de la bolsa común de una localidad en un mes. Contabilidad pasa de `costos_agricolas_por_distribuir` a
 * «en proceso» (o «en formación») de cada ciclo, y lo no absorbido a `costos_agricolas_no_absorbidos` (§9.3). El de
 * cierre (`deCierre`) no tiene líneas: todo va a gasto.
 */
export interface DatosDeReparto {
  empresaId: string;
  localidadId: string;
  repartoId: string;
  /** El primer día del mes repartido. */
  mes: string;
  fecha: string;
  deCierre: boolean;
  noAbsorbidoCentavos: number;
  lineas: LineaDeRepartoDeEvento[];
}

/**
 * Una renta en especie del mes se devengó como costo del ciclo (o de la bolsa común): cantidad × valor de mercado. Va en
 * Debe de «en proceso» (o de la bolsa) y en Haber de `renta_en_especie_por_pagar`; la entrega por Ventas y cobros la cancela.
 */
export interface DatosDeRentaEnEspecie extends Omit<BaseDeEventoDeCultivos, 'cicloId' | 'cultivoId' | 'claseDeCiclo'> {
  cicloId: string | null;
  cultivoId: string | null;
  claseDeCiclo: string | null;
  asignacionId: string;
  contratoId: string;
  articuloId: string;
  /** El mes devengado (primer día). */
  mes: string;
  cantidad: string;
  aBolsa: boolean;
  montoCentavos: number;
}

/**
 * La depreciación de un mes de un activo de Activos fijos que se cargó a un ciclo (la campaña de su plantación o el
 * ciclo de un activo dedicado) o a la bolsa común. Contabilidad reclasifica el gasto de depreciación de la clase del
 * activo a «en proceso» o «en formación», o a `costos_agricolas_por_distribuir` si va a la bolsa (§9.3).
 */
export interface DatosDeDepreciacionCargada extends Omit<
  BaseDeEventoDeCultivos,
  'cicloId' | 'cultivoId' | 'claseDeCiclo'
> {
  cicloId: string | null;
  cultivoId: string | null;
  claseDeCiclo: string | null;
  cargoId: string;
  activoFijoId: string;
  claseDeActivoId: string;
  aBolsa: boolean;
  montoCentavos: number;
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** La depreciación de un mes de un activo se cargó a un ciclo o a la bolsa común. */
    'cultivos.depreciacion_cargada': DatosDeDepreciacionCargada;
    /** Se anuló el cargo por depreciación: compensa a `depreciacion_cargada`. */
    'cultivos.cargo_de_depreciacion_anulado': DatosDeDepreciacionCargada;
    /** Se asignó un costo del libro o de Bancos a un ciclo o a la bolsa común. */
    'cultivos.costo_asignado': DatosDeCostoAsignado;
    /** Se repartió la bolsa común de una localidad en un mes: una parte a cada ciclo y lo no absorbido, a gasto. */
    'cultivos.reparto_registrado': DatosDeReparto;
    /** Se anuló el reparto: compensa a `reparto_registrado`. */
    'cultivos.reparto_anulado': DatosDeReparto;
    /** Se anuló la asignación: compensa a `costo_asignado`. */
    'cultivos.asignacion_anulada': DatosDeCostoAsignado;
    /** Se devengó la renta en especie de un mes contra «Renta en especie por pagar». */
    'cultivos.renta_en_especie_devengada': DatosDeRentaEnEspecie;
    /** Se anuló la renta devengada: compensa a `renta_en_especie_devengada`. */
    'cultivos.renta_en_especie_anulada': DatosDeRentaEnEspecie;
    /** Una labor devengó jornales contra «Jornales por pagar» (el pago en Bancos o Caja chica lo cancela). */
    'cultivos.jornales_devengados': DatosDeJornales;
    /** Se anuló la labor: compensa a `jornales_devengados`. */
    'cultivos.jornales_anulados': DatosDeJornales;
    /** Una aplicación sacó insumos de la bodega para el ciclo (contra el inventario del tipo de cada artículo). */
    'cultivos.insumos_aplicados': DatosDeInsumosDeAplicacion;
    /** Se anuló la aplicación: compensa a `insumos_aplicados`. */
    'cultivos.aplicacion_anulada': DatosDeInsumosDeAplicacion;
    /** El recálculo de Inventarios cambió el costo de un insumo ya aplicado. */
    'cultivos.insumos_recalculados': DatosDeInsumosRecalculados;
    /**
     * La parte de un recálculo que le tocaba a un ciclo nuevo de una división ya cerrado fue a variación.
     * Partida propuesta (Debe `variacion_de_produccion_agricola`, Haber `cultivos_en_proceso`) sin validar por
     * `contador-guatemala` (CU-6e-P6): Contabilidad no debe escucharlo hasta tener su dictamen.
     */
    'cultivos.ajuste_de_division_a_variacion': DatosDeAjusteDeDivisionAVariacion;
  }
}
