import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type OrigenDeAsignacion = 'linea_de_compra' | 'movimiento_bancario' | 'renta_en_especie';

/** Una recomendación del servidor que no impide asignar. */
export interface AvisoDeAsignacion {
  codigo:
    | 'fecha_movida_a_periodo_abierto'
    | 'costo_sin_factura'
    | 'origen_anterior_al_inicio'
    | 'cuenta_de_la_renta'
    | 'cosecha_repartida_por_area';
  mensaje: string;
  fechaOriginal?: string;
}

/** Una asignación tal como la manda el servidor; el dinero va como texto. */
export interface Asignacion {
  id: string;
  anio: number;
  numero: number;
  fecha: string;
  fechaDelOrigen: string;
  localidadId: string;
  cicloId: string | null;
  cicloCodigo: string | null;
  rubroId: string;
  rubroNombre: string;
  origen: OrigenDeAsignacion;
  /** Solo en la renta en especie. */
  contratoId: string | null;
  mes: string | null;
  cantidad: string | null;
  articuloId: string | null;
  valorUnitario: string | null;
  /** Lo pactado al anotar la renta: el porcentaje de la cosecha y la unidad de la cantidad y del precio. */
  porcentajeDeCosecha: string | null;
  unidad: string | null;
  monto: string;
  observaciones: string | null;
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  avisos: AvisoDeAsignacion[];
}

/** Una línea de una compra con saldo por asignar. */
export interface LineaPorAsignar {
  lineaId: string;
  documentoId: string;
  numeroDeLinea: number;
  documento: string;
  fecha: string;
  proveedorNombre: string;
  conceptoId: string;
  conceptoNombre: string;
  descripcion: string | null;
  costo: string;
  asignado: string;
  porAsignar: string;
  sinFactura: boolean;
  /** Cómo se ofrece «Ya está contado»: en vez de asignar (compra de antes de empezar), como enlace, o nada. */
  yaContado: 'principal' | 'enlace' | null;
}

/** Un egreso de Bancos con saldo por asignar. */
export interface MovimientoPorAsignar {
  movimientoId: string;
  fecha: string;
  cuentaNombre: string;
  beneficiario: string | null;
  referencia: string | null;
  conceptoId: string;
  conceptoNombre: string;
  monto: string;
  asignado: string;
  porAsignar: string;
}

/** La bandeja: lo que se ofrece de cada módulo y el aviso fijo para lo que no tiene factura. */
export interface Bandeja {
  lineas: LineaPorAsignar[];
  movimientos: MovimientoPorAsignar[];
  ofrece: { libro: boolean; bancos: boolean };
  avisoSinFactura: string;
}

/** Lo que se manda para asignar: con `cicloId` va al ciclo; sin él, a la bolsa común de `localidadId`. */
export interface DatosDeAsignacion {
  origen: OrigenDeAsignacion;
  origenId: string;
  cicloId: string | null;
  localidadId: string | null;
  rubroId: string;
  monto: string;
  observaciones: string | null;
}

/** Una renta en especie del mes; el monto lo calcula el servidor (cantidad × valor de mercado). */
export interface DatosDeRentaEnEspecie {
  contratoId: string;
  cicloId: string | null;
  localidadId: string | null;
  rubroId: string;
  /** Cualquier día del mes; viaja el día 1. */
  mes: string;
  cantidad: string;
  articuloId: string;
  valorUnitario: string;
  /** Confirma que el artículo es distinto al de las rentas vigentes del contrato. */
  confirmarArticuloDistinto: boolean;
  observaciones: string | null;
}

export interface FiltrosDeBandeja {
  desde?: string | null;
  hasta?: string | null;
}

export interface FiltrosDeAsignaciones extends FiltrosDeBandeja {
  cicloId?: string | null;
  localidadId?: string | null;
}

const RUTA = '/cultivos/asignaciones';

/** Solo viaja lo que tiene valor. */
function consultaDe(filtros: FiltrosDeAsignaciones, base: Record<string, string> = {}): Record<string, string> {
  const consulta = { ...base };
  for (const [clave, valor] of Object.entries(filtros)) if (valor) consulta[clave] = valor;
  return consulta;
}

export class ApiAsignaciones {
  constructor(private readonly http: ClienteHttp) {}

  bandeja(filtros: FiltrosDeBandeja = {}) {
    return this.http.obtener<Bandeja>('/cultivos/por-asignar', consultaDe(filtros));
  }

  /** Con las anuladas, para que el historial quede completo. */
  listar(filtros: FiltrosDeAsignaciones = {}) {
    return this.http.obtener<Asignacion[]>(RUTA, consultaDe(filtros, { incluirAnuladas: 'true' }));
  }

  asignar(datos: DatosDeAsignacion) {
    return this.http.crear<Asignacion>(RUTA, datos);
  }

  /** Devenga la renta en especie de un mes contra un contrato de Parcelas. */
  devengarRenta(datos: DatosDeRentaEnEspecie) {
    return this.http.crear<Asignacion>(`${RUTA}/renta-en-especie`, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Asignacion>(`${RUTA}/${id}/anular`, { motivo });
  }
}

export const apiAsignaciones = new ApiAsignaciones(clienteHttp);
