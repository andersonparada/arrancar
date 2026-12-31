import type { ClaseDeBaja } from '../../dominio/baja-por-facturar.js';

export interface LineaPorLigarSolicitada {
  lineaId: string;
  /** Solo cuando otro módulo liga una parte de la línea: su costo en quetzales; `cantidadFacturada` es la de la parte. */
  costoDeLaParte?: string;
  /** Lo que factura la línea, en `unidadId` o en la unidad base. */
  cantidadFacturada: string;
  unidadId: string | null;
  /** Las entradas que cubre; sin cantidad, todo lo que les quede. */
  entradas: { movimientoId: string; cantidad: string | null }[];
}

export interface SolicitudDeLiga {
  claveDeIdempotencia: string;
  documentoDeCompraId: string;
  motivoDeLaDiferencia: string | null;
  lineas: LineaPorLigarSolicitada[];
}

export interface SolicitudDeBaja {
  claveDeIdempotencia: string;
  fecha: string;
  claseDeBaja: ClaseDeBaja;
  motivo: string;
  soporte: string;
  renglones: { movimientoDeEntradaId: string; cantidad: string; unidadId: string | null }[];
}

export interface RenglonLigadoDto {
  entradaId: string;
  movimientoId: string;
  lineaId: string;
  cantidad: string;
  costoRecibido: string;
  costoFacturado: string;
}

export interface LigaDto {
  /** Nulo en un ensayo: no quedó nada guardado. */
  ligaId: string | null;
  documentoDeCompraId: string;
  fecha: string;
  renglones: RenglonLigadoDto[];
  /** A dónde fue la diferencia: lo que sigue en bodega y lo que ya había salido. */
  ajuste: { enBodega: string; yaSalido: string };
  avisos: string[];
}
