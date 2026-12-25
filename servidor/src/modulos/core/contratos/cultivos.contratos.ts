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
  /** La del hecho. En una anulación, la de la fila contraria del auxiliar, no la del día en que se anuló. */
  fecha: string;
}

/**
 * El costo de los jornales de una labor y su carga laboral. La carga se parte en prestaciones y cuotas patronales
 * porque Contabilidad las acredita a pasivos distintos (§22.1): `prestaciones_por_pagar` y `cuotas_patronales_por_pagar`,
 * que no se comparten con las cuentas de Planilla (dictamen del 2026-12-21).
 */
export interface DatosDeJornales extends BaseDeEventoDeCultivos {
  laborId: string;
  /** Lo que se debe a los jornaleros (`jornales_por_pagar`); **no incluye** la carga laboral, que va aparte. */
  montoCentavos: number;
  /**
   * La parte de `montoCentavos` que corresponde a jornales de quien no cotiza al IGSS. Contabilidad no la usa para la
   * partida: es el dato de la diferencia permanente para el ISR (LAT art. 22) que informa el reporte «Jornales sin IGSS».
   */
  jornalesSinIgssCentavos: number;
  prestacionesCentavos: number;
  cuotasPatronalesCentavos: number;
  cargaLaboralCentavos: number;
  /**
   * Solo al anular: la labor es anterior a la fecha de inicio de la empresa, así que Cultivos deja de contarla en todos
   * los cortes y Contabilidad no espera verla hasta el día de la anulación.
   */
  anteriorAlInicio?: boolean;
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

/**
 * Lo que dicen los eventos de una aplicación de insumos.
 *
 * Partida de `cultivos.aplicacion_anulada` (dictamen del 2026-12-21; regla programada en CU-CT-b): por
 * renglón, Debe el inventario del `tipoDeInventario` por `costoCentavos + variacionCentavos`; Haber «en proceso» (o «en
 * formación») por `costoCentavos`; Haber `variacion_de_produccion_agricola` por `variacionCentavos` (resultados del
 * período en curso, NIIF para las Pymes 10.16). Ajustes: (a) con `variacionCentavos` negativo la variación va al Debe;
 * (b) `ReabrirCiclo` devuelve al ciclo que se reabre los ajustes de división llevados a variación (con
 * `ajuste_de_division_desde_variacion`), para que no quede variación huérfana;
 * (c) con `tipoDeInventario` vacío el hecho queda con error: nunca se usa una cuenta general de inventario.
 */
export interface DatosDeInsumosDeAplicacion extends BaseDeEventoDeCultivos {
  aplicacionId: string;
  documentoDeInventarioId: string;
  renglones: RenglonDeInsumoAplicado[];
}

/** Un insumo ya aplicado cuyo costo cambió: una fila de `cultivos.recalculos_de_insumos`, con su ciclo y su localidad. */
export interface RenglonDeInsumoRecalculado extends Omit<BaseDeEventoDeCultivos, 'empresaId'> {
  recalculoId: string;
  aplicacionId: string;
  /** El renglón recosteado y su artículo con el tipo de inventario: Contabilidad usa el inventario de ese tipo (§9.3). */
  movimientoId: string;
  articuloId: string;
  tipoDeInventario: string;
  /** Lo que se registró, con signo. */
  diferenciaCentavos: number;
  /** `desde_variacion`: lo que vuelve al ciclo cuando se reabre. */
  tratamiento: 'al_ciclo' | 'a_variacion' | 'desde_variacion';
  /** Del inventario (costo propio) o de la variación (reparto o devolución). */
  contrapartida: 'inventario' | 'variacion';
  /** El flete, la rebaja o el ajuste de un cierre; nulo si es el costo propio. */
  documentoDeCostoId: string | null;
  /** El recálculo que esta devolución compensa. */
  restituyeAId: string | null;
}

/**
 * Cambió el costo de insumos ya aplicados (versión 2): un evento por cada registro o reapertura, con todos sus
 * recálculos. Así Contabilidad recorre el registro de eventos una vez y da una partida por aplicación y fecha.
 */
export interface DatosDeInsumosRecalculados {
  empresaId: string;
  /** La menor de las fechas de los renglones. */
  fecha: string;
  renglones: RenglonDeInsumoRecalculado[];
}

/** La versión 1: un solo insumo en la raíz, siempre contra el inventario. Contabilidad la sigue leyendo. */
export interface DatosDeInsumosRecalculadosV1 extends BaseDeEventoDeCultivos {
  aplicacionId: string;
  movimientoId: string;
  articuloId: string;
  tipoDeInventario: string;
  diferenciaCentavos: number;
  tratamiento: 'al_ciclo' | 'a_variacion';
}

/**
 * Lo que dicen los dos eventos de un ajuste de división que cambió la variación de producción agrícola por un recálculo
 * de insumos (`diseno-cultivos.md` §22.3, CU-6e-P3 y P6).
 *
 * - `cicloId`, `cultivoId` y `claseDeCiclo` son los del ciclo que **cede**: el origen de esa división, no la raíz de la
 *   cadena (en X -> Y -> Z, el que cede en la segunda división es Y).
 * - `cicloNuevoId`, `cultivoNuevoId`, `claseDeCicloNuevo` y `destinoNuevoId` (si el ciclo nuevo tiene destino) son los del
 *   ciclo que **recibe**; la variación se analiza con el cultivo del ciclo nuevo.
 * - `tipoDeInventario` solo informa: Contabilidad no lo usa para abonar inventario, porque eso ya lo hizo
 *   `cultivos.insumos_recalculados`.
 * - `fecha` es la del recálculo; si el período contable está cerrado se aplica la misma regla que a `insumos_recalculados`.
 *   En los ajustes que crea la reapertura es la del ajuste que se compensa (o el primer día abierto).
 */
export interface DatosDeAjusteDeDivisionPorVariacion extends BaseDeEventoDeCultivos {
  ajusteId: string;
  divisionId: string;
  cicloNuevoId: string;
  cultivoNuevoId: string;
  claseDeCicloNuevo: string;
  destinoNuevoId: string | null;
  tipoDeInventario: string;
  /** Con signo (ver cada evento). */
  montoCentavos: number;
}

/**
 * La parte de un recálculo que le tocaba al ciclo nuevo de una división, ya cerrado, fue a variación de producción
 * agrícola (el ciclo de origen la absorbe en `insumos_recalculados`; el nuevo no puede). Partida (validada por
 * `contador-guatemala`, CU-6e-P6): si `montoCentavos > 0`, Debe `variacion_de_produccion_agricola` y Haber la cuenta en
 * proceso del ciclo que cede (`cultivos_en_proceso` o `plantaciones_en_formacion`, según `claseDeCiclo`, como en §9.3);
 * si es menor que cero, la partida al revés.
 */
export type DatosDeAjusteDeDivisionAVariacion = DatosDeAjusteDeDivisionPorVariacion;

/**
 * La parte de un recálculo que le tocaba al ciclo nuevo de una división, con el ciclo de origen ya cerrado y el nuevo abierto
 * (CU-6e-P3): el origen dejó todo en variación (`insumos_recalculados` con `a_variacion`) y el ciclo nuevo recibe lo suyo.
 * Partida: si `montoCentavos > 0`, Debe la cuenta en proceso del ciclo que recibe (`cultivos_en_proceso` o
 * `plantaciones_en_formacion`, según `claseDeCicloNuevo`) y Haber `variacion_de_produccion_agricola`; si es menor que
 * cero, la partida al revés.
 */
export type DatosDeAjusteDeDivisionDesdeVariacion = DatosDeAjusteDeDivisionPorVariacion;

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
  /** El documento del Libro de compras o el movimiento de Bancos de origen: Contabilidad busca su partida y decide el Haber según dónde quedó (en el mismo ejercicio, en uno anterior o recogida por la apertura). */
  origenDocumentoId: string;
  aBolsa: boolean;
  /** Todo lo asignado: `baseCentavos + ivaNoAcreditableCentavos`. */
  montoCentavos: number;
  /** La parte sin IVA: Contabilidad la abona al gasto del concepto (`gasto_por_concepto` o `concepto_bancario`). */
  baseCentavos: number;
  /** La parte que es IVA no acreditable de la línea: Contabilidad la abona a `iva_no_acreditable` (o, sin enlace, al gasto). */
  ivaNoAcreditableCentavos: number;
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
  /** El tercero que recibe la renta (la contraparte del contrato): el auxiliar de `renta_en_especie_por_pagar`. Nulo en rentas viejas. */
  arrendadorTerceroId: string | null;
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
  /** El mes de la depreciación cargada (`aaaa-mm-01`): con él Contabilidad halla el cierre de Activos fijos. No es `fecha`, que puede venir movida. */
  mes: string;
  activoFijoId: string;
  claseDeActivoId: string;
  aBolsa: boolean;
  montoCentavos: number;
}

/** Lo que un cultivo de una finca (o su bolsa común) recibe del costo de una planilla; negativo si pesan las liberaciones. */
export interface LineaDeCostoDePlanilla {
  localidadId: string;
  /** Nulo en la bolsa. */
  cultivoId: string | null;
  claseDeCiclo: string | null;
  aBolsa: boolean;
  /** La siembra ya estaba cerrada: va a la variación de producción y no a «en proceso». */
  aVariacion?: boolean;
  montoCentavos: number;
}

/**
 * Lo que una planilla ya había cargado y cambia de cuenta: de la variación a «en proceso» (positivo, p. ej. al reabrir la
 * siembra) o al revés (negativo).
 */
export interface DatosDeReclasificacionDePlanilla {
  empresaId: string;
  reclasificacionId: string;
  fecha: string;
  lineas: LineaDeCostoDePlanilla[];
}

export interface DatosDeCostoDePlanilla {
  empresaId: string;
  planillaId: string;
  fecha: string;
  lineas: LineaDeCostoDePlanilla[];
}

declare module '../eventos/bus-eventos.js' {
  interface EventosDominio {
    /** El costo de una planilla aprobada llegó a las siembras: descarga «Mano de obra por asignar». */
    'cultivos.costo_de_planilla_asignado': DatosDeCostoDePlanilla;
    /** Se anuló la planilla: compensa a `costo_de_planilla_asignado`. */
    'cultivos.costo_de_planilla_anulado': DatosDeCostoDePlanilla;
    /** El costo de una planilla pasó de la variación a «en proceso», o al revés. Nunca se reversa: otro lo compensa. */
    'cultivos.costo_de_planilla_reclasificado': DatosDeReclasificacionDePlanilla;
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
    /** La parte de un recálculo que le tocaba al ciclo nuevo de una división cerrado fue a variación de producción (Debe variación, Haber en proceso del que cede). */
    'cultivos.ajuste_de_division_a_variacion': DatosDeAjusteDeDivisionAVariacion;
    /** El ciclo nuevo abierto recibió su parte de un recálculo del origen cerrado (Debe en proceso del que recibe, Haber variación). */
    'cultivos.ajuste_de_division_desde_variacion': DatosDeAjusteDeDivisionDesdeVariacion;
  }
}

/**
 * Un lugar de una labor (contrato común con `diseno-centros-de-costo.md`): todos son parcelas o todos son zonas. Lo
 * interpreta Cultivos; los demás módulos lo pasan tal cual. Las cantidades viajan como texto.
 */
export interface LugarDeLabor {
  tipo: 'parcela' | 'zona';
  id: string;
  areaM2: string | null;
  cantidad: string | null;
}
