import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { MedidaDeRubro } from './rubros.api';

export type MotivoSinComparar = 'solo_dinero' | 'sin_contabilidad' | 'sin_cuenta' | 'sin_concepto' | 'sin_fuente';

export type AvisoDelReporte =
  | 'sin_contabilidad'
  | 'gasto_del_libro_por_aprobacion'
  | 'compras_sin_documento'
  | 'incluye_compras_de_siembras'
  | 'jornales_de_siembra_aparte'
  | 'pedido_con_provision'
  | 'pedido_sin_precio'
  | 'entregas_sin_precio'
  | 'posible_repetido';

/** Lo que va fuera de los meses de un año: ajustes del cierre o lo traído al iniciar la contabilidad. */
export interface MontoDeUnAnio {
  anio: number;
  monto: string;
  sumaEnElTotal: boolean;
}

export interface MesDelReporte {
  mes: string;
  presupuesto: string;
  real: string | null;
  /** Solo con Órdenes de compra: lo pedido que no ha llegado. */
  pedido?: string;
}

interface RealDeFila {
  porMes: MesDelReporte[];
  ajustes: MontoDeUnAnio[];
  traidoAlIniciar: MontoDeUnAnio[];
  real: string | null;
  pedido?: string;
  facturadoSinContabilizar: string;
}

export interface FilaDelReporte extends RealDeFila {
  rubroId: string;
  nombre: string;
  grupo: string | null;
  motivoSinComparar: MotivoSinComparar | null;
  original: string;
  vigente: string;
  disponible: string | null;
}

export interface RealSinRubro extends RealDeFila {
  detalle: { id: string; nombre: string; monto: string }[];
  detalleOculto: boolean;
}

export interface SeccionDelReporte {
  mide: MedidaDeRubro;
  rubros: FilaDelReporte[];
  sinRubro: RealSinRubro | null;
}

/** Presupuestado contra gastado, tal como lo manda el servidor. */
export interface ContraReal {
  meses: string[];
  secciones: SeccionDelReporte[];
  costoDeLoVendido: RealSinRubro | null;
  notasDeComprasAnteriores: Record<'gasto' | 'compra' | 'inversion', string>;
  siembras: {
    porMes: { mes: string; monto: string }[];
    insumos: string;
    manoDeObra: string;
    otros: string;
  } | null;
  avisos: AvisoDelReporte[];
}

const ruta = (presupuestoId: string) => `/presupuestos/presupuestos/${presupuestoId}/contra-real`;

export class ApiContraReal {
  constructor(private readonly http: ClienteHttp) {}

  obtener(presupuestoId: string) {
    return this.http.obtener<ContraReal>(ruta(presupuestoId));
  }

  exportar(presupuestoId: string) {
    return this.http.descargar(`${ruta(presupuestoId)}/exportar`);
  }
}

export const apiContraReal = new ApiContraReal(clienteHttp);
