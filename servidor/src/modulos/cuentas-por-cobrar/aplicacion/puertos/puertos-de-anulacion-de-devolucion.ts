import type { AnulacionConMotivo } from './puertos-de-saldo-a-favor.js';

/** Lo que se necesita de la devolución que se anula. */
export interface DevolucionPorAnular {
  id: string;
  ventaId: string;
  cajaId: string;
  claseDeCaja: 'con_turno' | 'directa';
  clase: 'formal' | 'control';
  estado: 'vigente' | 'anulada';
  totalCentavos: number;
  entregadoCentavos: number;
  aFavorCentavos: number;
  certificacionId: string | null;
  fecha: string;
}

/** Lo que la devolución movió y hay que deshacer. */
export interface LoMovidoPorLaDevolucion {
  /** La devolución de saldo con la que salió el dinero, si pasó por la cartera. */
  saldo: { id: string; movimientoId: string | null } | null;
  /** La salida del turno, si salió de uno. */
  movimientoDeCajaId: string | null;
  /** La rebaja interna de la cartera, si es sin factura y pasó por ella. */
  abonoId: string | null;
  /** Las filas que volvieron al kardex (cada una es el origen de su documento). */
  filasEnElKardex: string[];
  /** De esas, los ingredientes que además salieron por ajuste porque se perdieron. */
  perdidas: string[];
}

export interface AnulacionDeDevolucion extends AnulacionConMotivo {
  fecha: string;
  autorizacionId: string | null;
}

export interface RepositorioDeAnulacionDeDevolucion {
  /** Toma su bloqueo hasta el fin de la transacción; nulo si no existe o no se ve su caja. */
  bloquear(id: string): Promise<DevolucionPorAnular | null>;
  loMovido(devolucionId: string): Promise<LoMovidoPorLaDevolucion>;
  anular(id: string, anulacion: AnulacionDeDevolucion): Promise<void>;
}
