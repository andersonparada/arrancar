import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { PapelDeProducto } from './productos-de-cultivo.api';

export type MetodoDeMedicion = 'bascula' | 'volumen' | 'conteo' | 'estimado';

/** Una recomendación del servidor que no impide guardar la cosecha. */
export interface AvisoDeCosecha {
  codigo:
    | 'carencia'
    | 'subproducto_importante'
    | 'subproducto_sin_saldo'
    | 'costo_sin_absorber'
    | 'sin_produccion_esperada'
    | 'coproducto_sin_produccion_esperada'
    | 'sin_presupuesto'
    | 'ingreso_de_formacion_antes_de_venta';
  mensaje: string;
}

/** Un producto que entró a la bodega; el precio y el costo son nulos para quien no tiene `costos.ver`. */
export interface RenglonDeCosecha {
  id: string;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  papel: PapelDeProducto;
  precioDeReferencia: string | null;
  cuentaEnProduccion: boolean;
  cantidad: string;
  calidad: string | null;
  costoUnitarioProvisional: string | null;
  costo: string | null;
  metodoDeMedicion: MetodoDeMedicion;
  volumenM3: string | null;
  densidadTM3: string | null;
  mermaNormalPct: string | null;
  cantidadBruta: string | null;
  humedadPct: string | null;
  boletaDeBascula: string | null;
}

/** Una cosecha tal como la manda el servidor; el dinero es nulo para quien no tiene `costos.ver`. */
export interface Cosecha {
  id: string;
  anio: number;
  numero: number;
  cicloId: string;
  cicloCodigo: string;
  localidadId: string;
  /** La anotada o, si el ciclo tiene una sola, esa. */
  parcela: { codigo: string; nombre: string } | null;
  /** El ciclo tiene varias parcelas y la cosecha no dice de cuál salió. */
  sinParcelaAnotada: boolean;
  fecha: string;
  bodegaId: string;
  bodegaNombre: string;
  costoTotal: string | null;
  valuacion: 'costo' | 'valor_de_referencia' | 'otros_ingresos';
  avisoDeCarencia: boolean;
  /** Se anotó con el ciclo ya cerrado: queda fuera del costo del ciclo. */
  recibidaTrasCierre: boolean;
  observaciones: string | null;
  estado: 'vigente' | 'anulada';
  motivoDeAnulacion: string | null;
  renglones: RenglonDeCosecha[];
  avisos: AvisoDeCosecha[];
}

/** Un producto al registrar: lo medido en la unidad base del artículo, o el volumen y la densidad. */
export interface DatosDeProductoCosechado {
  articuloId: string;
  cantidad: string | null;
  calidad: string | null;
  metodoDeMedicion: MetodoDeMedicion;
  volumenM3: string | null;
  densidadTM3: string | null;
  mermaNormalPct: string | null;
  humedadPct: string | null;
  boletaDeBascula: string | null;
}

/** Lo que se manda para registrar una cosecha. */
export interface DatosDeCosecha {
  cicloId: string;
  parcelaId: string | null;
  fecha: string;
  bodegaId: string;
  observaciones: string | null;
  renglones: DatosDeProductoCosechado[];
}

/** Los filtros de la lista; solo viaja lo que tiene valor. */
export interface FiltrosDeCosechas {
  cicloId?: string | null;
  localidadId?: string | null;
  desde?: string | null;
  hasta?: string | null;
}

const RUTA = '/cultivos/cosechas';

/** Los filtros como consulta; las anuladas se piden para que el historial quede completo. */
function consultaDe(filtros: FiltrosDeCosechas): Record<string, string> {
  const consulta: Record<string, string> = { incluirAnuladas: 'true' };
  for (const [clave, valor] of Object.entries(filtros)) if (valor) consulta[clave] = valor;
  return consulta;
}

export class ApiCosechas {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeCosechas = {}) {
    return this.http.obtener<Cosecha[]>(RUTA, consultaDe(filtros));
  }

  registrar(datos: DatosDeCosecha) {
    return this.http.crear<Cosecha>(RUTA, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Cosecha>(`${RUTA}/${id}/anular`, { motivo });
  }
}

export const apiCosechas = new ApiCosechas(clienteHttp);
