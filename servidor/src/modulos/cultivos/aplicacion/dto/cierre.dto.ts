import type { PedidoDeAjuste } from '../../dominio/ajuste-de-renta-al-cerrar.js';
import type { OrigenDelPrecioPropuesto } from '../../dominio/precio-propuesto-de-renta.js';

/** Una recomendación del cierre que no lo impide. */
export interface AvisoDeCierre {
  codigo:
    | 'subproducto_pendiente'
    | 'deterioro_posible'
    | 'renta_por_debajo_de_la_cosecha'
    | 'renta_ajustada_al_cerrar'
    | 'precio_de_referencia_del_catalogo'
    | 'fecha_de_cierre_movida'
    | 'cosecha_fuera_de_contrato'
    | 'renta_no_devengada'
    | 'articulo_de_renta_distinto'
    | 'renta_sin_articulo_en_el_contrato'
    | 'renta_en_cero_por_varios_productos'
    | 'renta_devengada_de_otro_producto'
    | 'parcela_con_otro_ocupante'
    | 'sin_precio_para_valor_neto'
    | 'cosecha_repartida_por_area'
    | 'cuenta_de_la_renta'
    | 'repartos_sin_la_plantacion'
    | 'variacion_devuelta_al_ciclo'
    | 'mano_de_obra_devuelta_al_ciclo'
    | 'falta_la_mano_de_obra'
    | 'cosechas_tras_cierre_fuera_del_costo';
  mensaje: string;
}

/** El devengo de ajuste de la renta en porcentaje que lleva el cierre; el monto y el valor son nulos para quien no tiene `costos.ver`. */
export interface AjusteDeRentaDto {
  contratoId: string;
  /** El número del contrato, para rotularlo («Contrato 3»). */
  numeroDeContrato: number;
  /** El nombre del arrendante del contrato, para reconocerlo («Pérez, contrato 3»). */
  arrendante: string;
  articuloId: string;
  articuloNombre: string;
  /** La unidad base del artículo. */
  unidad: string;
  /** El mes (su primer día, `AAAA-MM-01`) del último devengo del contrato en el ciclo; nulo si no tiene. Solo en la propuesta. */
  mesDelUltimoDevengo: string | null;
  /** El porcentaje de la cosecha que paga el contrato; nulo si el contrato ya no lo guarda. */
  porcentaje: string | null;
  /** El precio que se propone para valuar lo que falta (solo en la propuesta, de lo que se devenga y con `costos.ver`). */
  precioPropuesto: { valor: string; origen: OrigenDelPrecioPropuesto } | null;
  sentido: 'devengar' | 'revertir';
  /** Con signo. */
  cantidad: string;
  cantidadPropuesta: string;
  valorUnitario: string | null;
  monto: string | null;
  motivo: string | null;
  /**
   * El producto no es el pactado y hay que confirmarlo (`por_confirmar`) o la empresa no lo permite (`bloqueado`): sin
   * resolverlo no se cierra. Nulo si no hay objeción y en los cierres ya hechos.
   */
  articuloDistinto: 'por_confirmar' | 'bloqueado' | null;
}

/**
 * El método con que se midió el costo conjunto de un ciclo, que el cierre deja como rastro: los tres valores de
 * `cultivos.cosechas.*` y de dónde salieron (la copia del ciclo, o la configuración vigente al cerrar).
 */
export interface MetodoDelCierre {
  coproductoAparte: 'equivalente_por_valor' | 'valor_neto' | 'rechazar';
  subproductoAparte: 'valor_neto_con_tope' | 'sin_valor' | 'rechazar';
  sinProduccionEsperada: 'avisar' | 'bloquear';
  origen: 'copia_del_ciclo' | 'vigente_al_cerrar' | 'relleno_por_migracion';
}

/** Lo que liquidó el cierre de un ciclo; los montos son nulos para quien no tiene `costos.ver`. */
export interface CierreDeCicloDto {
  id: string;
  cicloId: string;
  fecha: string;
  estado: 'vigente' | 'revertido';
  costoReal: string | null;
  costoProvisional: string | null;
  perdidas: string | null;
  diferencia: string | null;
  ajustado: string | null;
  deterioro: string | null;
  absorbido: string | null;
  aResultados: string | null;
  documentosDeInventarioIds: string[];
  ajustesDeRenta: AjusteDeRentaDto[];
  /** El precio es nulo para quien no tiene `costos.ver`. */
  preciosDeReferencia: Array<{ articuloId: string; origen: 'anotado' | 'catalogo'; precio: string | null }>;
  /** El método con que se midió el costo conjunto; no lleva montos. */
  metodo: MetodoDelCierre;
  fechaDeReversion: string | null;
  motivoDeReversion: string | null;
}

/**
 * El precio con que el cierre reparte el costo de un producto, con su unidad (la base del artículo). `cosecha` es el que
 * copiaron las cosechas (solo se lee: se corrige en la cosecha); `anotado` y `catalogo` valúan los renglones sin precio
 * copiado y se pueden cambiar al cerrar. Un artículo con renglones de las dos clases sale en dos filas. Los precios y los
 * valores son nulos sin `costos.ver`.
 */
export interface PrecioDeReferenciaPropuesto {
  articuloId: string;
  articuloNombre: string;
  unidad: string;
  origen: 'cosecha' | 'anotado' | 'catalogo';
  /** Quetzales por unidad; en `cosecha`, el promedio ponderado (valor entre cantidad). */
  precio: string | null;
  /** Solo en `cosecha`. */
  cosecha: DetalleDelPrecioDeCosecha | null;
}

export interface DetalleDelPrecioDeCosecha {
  cantidad: string;
  /** La suma de cantidad × precio copiado: lo que pesa en el reparto. */
  valor: string | null;
  cosechas: number;
  /** La fecha de la cosecha más reciente con precio copiado. */
  ultimaFecha: string;
  /** Solo si los precios de sus renglones difieren y quien lee ve costos: los precios sin `costos.ver` no se mandan. */
  rango: null | { minimo: string; maximo: string; ultimoPrecio: string };
}

/** Lo que se ve antes de confirmar el cierre: nada se escribe; los montos son nulos sin `costos.ver`. */
export interface PropuestaDeCierreDto {
  fecha: string;
  /** La fecha que la pantalla propone según `cultivos.cierre.fecha_sugerida`; nula si su período está cerrado. */
  fechaSugerida: string | null;
  diferencia: string | null;
  ajustado: string | null;
  deterioro: string | null;
  ajustesDeRenta: AjusteDeRentaDto[];
  /** Los días desde el último devengo que lo hacen antiguo (`cultivos.renta_en_especie.dias_para_devengo_antiguo`); 0 apaga el aviso. */
  diasParaDevengoAntiguo: number;
  preciosDeReferencia: PrecioDeReferenciaPropuesto[];
  avisos: AvisoDeCierre[];
  /**
   * Si la fecha pedida (o la de hoy) se rechaza (período cerrado, costos posteriores…): el motivo, con los montos y
   * los avisos vacíos; la pantalla usa `fechaSugerida` para elegir otra. Nulo si la fecha sirve.
   */
  rechazoDeFecha: { codigo: string; mensaje: string; detalles: unknown } | null;
}

/** Lo que responde cerrar un ciclo: el cierre y los avisos. */
export interface ResultadoDeCierreDto {
  cierre: CierreDeCicloDto;
  avisos: AvisoDeCierre[];
}

/** Lo que se pide para cerrar: la fecha (hoy por omisión), la de la última cosecha o la del último movimiento. */
export interface SolicitudDeCierre {
  fecha?: string | undefined;
  /** Usa la fecha de la última cosecha o pérdida en lugar de hoy; se rechaza si el ciclo tiene algo posterior. */
  enLaFechaDeLaUltimaCosecha?: boolean | undefined;
  /** Usa la fecha de la última cosecha, pérdida o costo del ciclo, la que sea más tardía. */
  enLaFechaDelUltimoMovimiento?: boolean | undefined;
  /** El precio en finca (quetzales por unidad base) de los artículos a los que los cortes no copiaron precio. */
  preciosEnFinca?: Array<{ articuloId: string; precio: string }> | undefined;
  /** Lo que se baja de la renta propuesta, o el valor de mercado con que se devenga (renta en porcentaje). */
  ajustesDeRenta?: PedidoDeAjuste[] | undefined;
}

export interface VistaDeCierres {
  verCostos: boolean;
  /** `parcelas.contratos.ver` con Parcelas activo; si falta, no los ve. */
  verContratos?: boolean;
}
