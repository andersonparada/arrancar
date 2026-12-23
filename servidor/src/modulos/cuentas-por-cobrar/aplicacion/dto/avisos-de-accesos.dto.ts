export interface AvisoDeAccesoDto {
  codigo: 'usuario_sin_bodega_de_la_caja';
  cajaId: string;
  mensaje: string;
}

/** Una caja asignada cuya bodega el usuario no tiene asignada; el nombre es nulo si quien pregunta no ve la bodega. */
export interface CajaSinSuBodega {
  cajaId: string;
  caja: string;
  bodega: string | null;
}
