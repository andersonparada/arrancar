import type { MetodoDeMedicion, ValuacionDeCosecha } from '../../dominio/datos-de-cosecha.js';
import type { PapelDeProducto } from '../../dominio/productos-de-cultivo.js';

/** Una recomendación que no impide guardar la cosecha. */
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

/** Un producto que entró a bodega; el precio y el costo son nulos para quien no tiene `costos.ver`. */
export interface RenglonDeCosechaDto {
  id: string;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  papel: PapelDeProducto;
  precioDeReferencia: string | null;
  cuentaEnProduccion: boolean;
  loteId: string | null;
  cantidad: string;
  calidad: string | null;
  costoUnitarioProvisional: string | null;
  costo: string | null;
  movimientoId: string;
  metodoDeMedicion: MetodoDeMedicion;
  volumenM3: string | null;
  densidadTM3: string | null;
  mermaNormalPct: string | null;
  cantidadBruta: string | null;
  humedadPct: string | null;
  boletaDeBascula: string | null;
}

/** Una cosecha tal como se ve en pantalla. El dinero va como texto y es nulo para quien no tiene `costos.ver`. */
export interface CosechaDto {
  id: string;
  anio: number;
  numero: number;
  cicloId: string;
  cicloCodigo: string;
  localidadId: string;
  parcelaId: string | null;
  /** La parcela que se muestra: la anotada o, si el ciclo tiene una sola, esa. */
  parcela: { codigo: string; nombre: string } | null;
  /** El ciclo tiene varias parcelas y la cosecha no dice de cuál salió. */
  sinParcelaAnotada: boolean;
  fecha: string;
  bodegaId: string;
  bodegaNombre: string;
  documentoDeInventarioId: string;
  costoTotal: string | null;
  valuacion: ValuacionDeCosecha;
  avisoDeCarencia: boolean;
  /** Se anotó con el ciclo ya cerrado (subproducto): queda fuera del costo del ciclo. */
  recibidaTrasCierre: boolean;
  observaciones: string | null;
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  renglones: RenglonDeCosechaDto[];
  avisos: AvisoDeCosecha[];
}

/** Un producto de la solicitud: lo medido en la unidad base del artículo (o el volumen y la densidad). */
export interface SolicitudDeProductoCosechado {
  articuloId: string;
  /** Lo medido, antes de la merma normal. Se omite al medir por volumen: se calcula. */
  cantidad: string | null;
  calidad: string | null;
  metodoDeMedicion: MetodoDeMedicion;
  volumenM3: string | null;
  densidadTM3: string | null;
  mermaNormalPct: string | null;
  humedadPct: string | null;
  boletaDeBascula: string | null;
}

/** Lo que se recibe para registrar una cosecha, ya validado en su forma. */
export interface SolicitudDeCosecha {
  cicloId: string;
  parcelaId: string | null;
  fecha: string;
  bodegaId: string;
  observaciones: string | null;
  renglones: SolicitudDeProductoCosechado[];
}

export interface FiltrosDeCosechas {
  cicloId?: string;
  localidadId?: string;
  bodegaId?: string;
  articuloId?: string;
  desde?: string;
  hasta?: string;
  incluirAnuladas?: boolean;
}

/** Quién mira: sin `costos.ver` no ve dinero; sin ver contratos, un rechazo no habla de la renta. */
export interface VistaDeCosechas {
  verCostos: boolean;
  /** `parcelas.contratos.ver` con Parcelas activo; si falta, no los ve. */
  verContratos?: boolean;
}
