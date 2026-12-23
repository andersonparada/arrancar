import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

const RUTA = '/cultivos/ciclos';

/** Una recomendación del cierre o de la reapertura que no impide hacerlos; el texto lo escribe el servidor. */
export interface AvisoDeCierre {
  codigo: string;
  mensaje: string;
}

/** El devengo de ajuste de la renta en porcentaje; el valor y el monto son nulos sin `costos.ver`. */
export interface AjusteDeRenta {
  contratoId: string;
  numeroDeContrato: number;
  /** El nombre del arrendante del contrato. */
  arrendante: string;
  articuloId: string;
  articuloNombre: string;
  /** La unidad base del producto. */
  unidad: string;
  /** El mes (su primer día) del último devengo; nulo si el contrato no tiene (solo en la propuesta). */
  mesDelUltimoDevengo: string | null;
  /** El porcentaje de la cosecha que paga el contrato. */
  porcentaje: string | null;
  /** El precio que el servidor propone para valuar lo que falta; nulo sin `costos.ver` o si no hay con qué. */
  precioPropuesto: { valor: string; origen: 'cosecha_reciente' | 'referencia' | 'ultimo_devengo' } | null;
  sentido: 'devengar' | 'revertir';
  cantidad: string;
  cantidadPropuesta: string;
  valorUnitario: string | null;
  monto: string | null;
  motivo: string | null;
  /** El producto no es el pactado: hay que confirmarlo o la empresa no lo permite. Nulo si no hay que resolver nada. */
  articuloDistinto?: 'por_confirmar' | 'bloqueado' | null;
}

/** El precio con que un producto entra al cálculo del cierre; el precio es nulo sin `costos.ver`. */
export interface PrecioDeReferenciaDelCierre {
  articuloId: string;
  origen: 'anotado' | 'catalogo';
  precio: string | null;
}

/** El resumen de lo que copiaron las cosechas de un artículo; los precios y el valor son nulos sin `costos.ver`. */
export interface DetalleDelPrecioDeCosecha {
  cantidad: string;
  /** La suma de cantidad × precio copiado: lo que pesa en el reparto. */
  valor: string | null;
  cosechas: number;
  /** La fecha de la cosecha más reciente con precio copiado. */
  ultimaFecha: string;
  /** Solo si los precios de sus renglones difieren y quien lee tiene `costos.ver`. */
  rango: null | { minimo: string; maximo: string; ultimoPrecio: string };
}

/**
 * Un precio de la propuesta, con su unidad: `cosecha` es el que copiaron las cosechas (promedio ponderado; solo se lee);
 * `anotado` y `catalogo` valúan los renglones sin precio copiado y se pueden cambiar al cerrar.
 */
export interface PrecioDeReferenciaPropuesto {
  articuloId: string;
  articuloNombre: string;
  unidad: string;
  origen: 'cosecha' | 'anotado' | 'catalogo';
  precio: string | null;
  cosecha: DetalleDelPrecioDeCosecha | null;
}

/** Por qué se rechazó la fecha pedida para cerrar. */
export interface RechazoDeFecha {
  codigo: string;
  mensaje: string;
}

/** Lo que se ve antes de confirmar el cierre: nada se escribe. */
export interface PropuestaDeCierre {
  fecha: string;
  fechaSugerida: string | null;
  diferencia: string | null;
  ajustado: string | null;
  deterioro: string | null;
  ajustesDeRenta: AjusteDeRenta[];
  /** Los días desde el último devengo que lo hacen antiguo; 0 apaga el aviso. */
  diasParaDevengoAntiguo: number;
  preciosDeReferencia: PrecioDeReferenciaPropuesto[];
  avisos: AvisoDeCierre[];
  rechazoDeFecha: RechazoDeFecha | null;
}

/** Cómo se midió el costo conjunto del ciclo; no lleva montos. */
export interface MetodoDelCierre {
  coproductoAparte: string;
  subproductoAparte: string;
  sinProduccionEsperada: string;
  origen: 'copia_del_ciclo' | 'vigente_al_cerrar' | 'relleno_por_migracion';
}

/** Lo que liquidó el cierre de un ciclo; los montos son nulos sin `costos.ver`. */
export interface CierreDeCiclo {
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
  ajustesDeRenta: AjusteDeRenta[];
  preciosDeReferencia: PrecioDeReferenciaDelCierre[];
  metodo: MetodoDelCierre;
  fechaDeReversion: string | null;
  motivoDeReversion: string | null;
}

/** Lo que responde cerrar o reabrir: el cierre y los avisos. */
export interface ResultadoDeCierre {
  cierre: CierreDeCiclo;
  avisos: AvisoDeCierre[];
}

/** Lo que se pide para proponer o hacer el cierre; solo viaja lo que tiene valor. */
export interface SolicitudDeCierre {
  fecha?: string;
  enLaFechaDeLaUltimaCosecha?: boolean;
  enLaFechaDelUltimoMovimiento?: boolean;
  preciosEnFinca?: Array<{ articuloId: string; precio: string }>;
  ajustesDeRenta?: Array<{
    contratoId: string;
    cantidad?: string;
    valorUnitario?: string;
    motivo?: string;
    confirmarArticuloDistinto?: boolean;
  }>;
}

export class ApiCierres {
  constructor(private readonly http: ClienteHttp) {}

  /** El cierre vigente (o el último revertido); es dinero: exige `cultivos.costos.ver`. */
  obtener(cicloId: string) {
    return this.http.obtener<CierreDeCiclo>(`${RUTA}/${cicloId}/cierre`);
  }

  /** Lo que haría el cierre con esos datos, sin escribir nada. */
  proponer(cicloId: string, solicitud: SolicitudDeCierre) {
    return this.http.crear<PropuestaDeCierre>(`${RUTA}/${cicloId}/cierre/propuesta`, solicitud);
  }

  cerrar(cicloId: string, solicitud: SolicitudDeCierre) {
    return this.http.crear<ResultadoDeCierre>(`${RUTA}/${cicloId}/cerrar`, solicitud);
  }

  reabrir(cicloId: string, motivo: string) {
    return this.http.crear<ResultadoDeCierre>(`${RUTA}/${cicloId}/reabrir`, { motivo });
  }
}

export const apiCierres = new ApiCierres(clienteHttp);
