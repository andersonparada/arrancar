import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type ClaseDeDiferencia = 'precio' | 'cantidad' | 'sin_recibir';
export type EstadoDelCotejo = 'coincide' | 'con_diferencias' | 'sin_orden' | 'no_se_pudo_comprobar';
export type MotivoSinComprobar = 'sin_precio' | 'otra_moneda' | 'por_repartir' | 'parte_sin_orden';

export interface Diferencia {
  clase: ClaseDeDiferencia;
  /** En la moneda de la orden; nulo sin ver precios. */
  monto: string | null;
  aceptada: boolean;
}

export interface LineaCotejada {
  lineaDeOrdenId: string;
  descripcion: string;
  unidadNombre: string | null;
  pedida: string;
  recibida: string;
  facturada: string;
  estado: EstadoDelCotejo;
  motivo: MotivoSinComprobar | null;
  diferencias: Diferencia[];
  precioMenor: boolean;
}

export interface CotejoDeOrden {
  estado: EstadoDelCotejo;
  diferencias: Diferencia[];
  /** La nota de crédito que habría que pedir. */
  porPedir: string | null;
  lineas: LineaCotejada[];
}

export interface FacturaLigada {
  ligaId: string;
  documentoId: string;
  tipo: string;
  numero: string;
  fecha: string;
  partes: {
    lineaDeOrdenId: string;
    descripcion: string;
    cantidad: string;
    total: string | null;
    repone: boolean | null;
  }[];
  /** Algo de lo que cobra entró a bodega después de ligarla. */
  porLigarEnBodega: boolean;
}

export interface FacturasDeLaOrden {
  facturas: FacturaLigada[];
  cotejo: CotejoDeOrden | null;
}

export interface FacturaPorLigar {
  documentoId: string;
  tipo: string;
  numero: string;
  fecha: string;
  moneda: string;
  lineas: {
    lineaId: string;
    numero: number;
    descripcion: string;
    total: string;
    libre: string;
    /** Por línea de la orden, lo recibido directo y sin ligar, en su unidad; nulo si no se puede saber. */
    recibidoDirecto: Record<string, string | null>;
  }[];
}

export interface ParteDeLiga {
  ordenId: string;
  lineaDeOrdenId: string;
  lineaDeDocumentoId: string;
  cantidad: string;
  total: string | null;
  repone: boolean | null;
}

export interface DatosDeLiga {
  claveDeIdempotencia: string;
  motivoDeLaDiferencia: string | null;
  partes: ParteDeLiga[];
}

/** Las facturas y notas ligadas a las órdenes de compra. */
export class ApiFacturas {
  private readonly ruta = '/compras/facturas';

  constructor(private readonly http: ClienteHttp = clienteHttp) {}

  deLaOrden = (ordenId: string): Promise<FacturasDeLaOrden> =>
    this.http.obtener(`/compras/ordenes/${ordenId}/facturas`);
  porLigar = (ordenId: string): Promise<FacturaPorLigar[]> =>
    this.http.obtener(`${this.ruta}/por-ligar?ordenId=${ordenId}`);
  ligar = (documentoId: string, datos: DatosDeLiga): Promise<{ ligaId: string; avisos: string[] }> =>
    this.http.crear(`${this.ruta}/${documentoId}/ligas`, datos);
  desligar = (ligaId: string, motivo: string): Promise<void> =>
    this.http.crear(`${this.ruta}/ligas/${ligaId}/anular`, { motivo });
  ligarEnBodega = (
    ligaId: string,
    datos: { claveDeIdempotencia: string; motivoDeLaDiferencia: string | null },
  ): Promise<{ ligaId: string; avisos: string[] }> => this.http.crear(`${this.ruta}/ligas/${ligaId}/bodega`, datos);
  aceptar = (documentoId: string, datos: { ordenId: string; motivo: string }): Promise<void> =>
    this.http.crear(`${this.ruta}/${documentoId}/aceptar-diferencias`, datos);
}

export const apiFacturas = new ApiFacturas();
