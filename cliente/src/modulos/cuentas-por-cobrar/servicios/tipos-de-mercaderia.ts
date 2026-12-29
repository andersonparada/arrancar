export type CausaDeMerma = 'perecedero_o_vencimiento' | 'caso_fortuito' | 'robo_o_hurto' | 'sin_causa_exceptuada';

export interface CausaDeUnArticulo {
  articuloId: string;
  causa: CausaDeMerma;
}

/** Algo que llevó lo hecho al momento; sin cantidades ni costos. */
export interface IngredienteAlMomento {
  articuloId: string;
  nombre: string;
}

/** La respuesta a «¿Volvió la mercadería?» al anular; la causa solo cuenta si no volvió. */
export interface DestinoDeLaMercaderia {
  volvio: boolean;
  causa: 'error_de_registro' | 'merma' | 'salida_especial' | null;
  causaConcreta:
    | 'perecedero_o_vencimiento'
    | 'caso_fortuito'
    | 'robo_o_hurto'
    | 'sin_causa_exceptuada'
    | 'retiro_del_dueno'
    | 'donacion'
    | 'muestra'
    | null;
}

/** La respuesta que se manda al anular: con su soporte si la salida por venta se reemplaza en Inventarios. */
export interface MercaderiaDeAnulacion extends DestinoDeLaMercaderia {
  /** El número y el archivo del acta o la denuncia de una merma. */
  soporteNumero?: string | null;
  soporteArchivoId?: string | null;
  /** En una merma, los ingredientes perdidos por una causa distinta. */
  causasPorArticulo?: CausaDeUnArticulo[];
  /** El soporte escrito de una salida especial, obligatorio en ella. */
  soporte?: string | null;
  entregadoA?: string | null;
}

/** El ajuste o la salida especial que reemplazó la salida de una venta anulada; sin costos. */
export interface DocumentoDeInventarioDeVenta {
  documentoId: string;
  clase: 'ajuste' | 'salida_especial';
  numero: number;
  estado: 'vigente' | 'anulado';
  ajusteId: string | null;
  requiereFactura: boolean;
}
