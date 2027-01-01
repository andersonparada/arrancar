import type { ClaseDeDiferencia, EstadoDelCotejo, MotivoSinComprobar } from '../../dominio/cotejo.js';
import type { ParteSolicitada } from '../../dominio/liga-con-factura.js';

export interface ParteDeOrdenSolicitada extends ParteSolicitada {
  ordenId: string;
}

export interface SolicitudDeLigaDeFactura {
  claveDeIdempotencia: string;
  /** Por qué el precio facturado no es el que se estimó al recibir, si Inventarios lo pide. */
  motivoDeLaDiferencia: string | null;
  partes: ParteDeOrdenSolicitada[];
}

export interface LigaHechaDto {
  ligaId: string;
  avisos: string[];
}

export interface FacturaPorLigarDto {
  documentoId: string;
  tipo: string;
  numero: string;
  fecha: string;
  moneda: string;
  /** Lo que todavía no está ligado, en la moneda del documento. */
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

export interface ParteLigadaDto {
  lineaDeOrdenId: string;
  descripcion: string;
  cantidad: string;
  /** En quetzales; nulo para quien no ve precios. */
  total: string | null;
  repone: boolean | null;
}

export interface FacturaLigadaDto {
  ligaId: string;
  documentoId: string;
  tipo: string;
  numero: string;
  fecha: string;
  partes: ParteLigadaDto[];
  /** Algo de lo que cobra entró a bodega después de ligarla y allá sigue por facturar. */
  porLigarEnBodega: boolean;
}

export interface DiferenciaDto {
  clase: ClaseDeDiferencia;
  /** En la moneda de la orden; nulo sin ver precios o sin ver la orden. */
  monto: string | null;
  aceptada: boolean;
}

export interface LineaCotejadaDto {
  lineaDeOrdenId: string;
  descripcion: string;
  unidadNombre: string | null;
  pedida: string;
  recibida: string;
  facturada: string;
  estado: EstadoDelCotejo;
  motivo: MotivoSinComprobar | null;
  diferencias: DiferenciaDto[];
  precioMenor: boolean;
}

export interface CotejoDeOrdenDto {
  estado: EstadoDelCotejo;
  /** Lo de toda la orden, por clase. */
  diferencias: DiferenciaDto[];
  /** La nota de crédito que habría que pedir; nulo sin ver precios. */
  porPedir: string | null;
  lineas: LineaCotejadaDto[];
}

export interface FacturasDeLaOrdenDto {
  facturas: FacturaLigadaDto[];
  cotejo: CotejoDeOrdenDto | null;
}

/** El cotejo de un documento del Libro: nunca dice número, localidad ni productos de una orden. */
export interface CotejoDeDocumentoDto {
  estado: EstadoDelCotejo;
  motivos: MotivoSinComprobar[];
  diferencias: DiferenciaDto[];
}
