import type { Pago, Retiro } from '../../servicios/pagos.tipos';

/** Lo que quien mira puede hacer: sus permisos. El estado lo dice el registro y el servidor vuelve a revisar todo. */
export interface PermisosDePagos {
  pagar: boolean;
  anular: boolean;
  verMontos: boolean;
  verCuentas: boolean;
}

export function accionesDelPago(pago: Pago, permisos: PermisosDePagos): { anular: boolean; archivoDeBanca: boolean } {
  const vigente = pago.estado === 'vigente';
  return {
    anular: vigente && permisos.anular,
    archivoDeBanca:
      vigente && pago.forma === 'transferencia' && permisos.pagar && permisos.verMontos && permisos.verCuentas,
  };
}

export function accionesDelRetiro(
  retiro: Retiro,
  permisos: PermisosDePagos,
): { repartir: boolean; liquidar: boolean; anular: boolean } {
  const abierto = retiro.estado === 'abierto';
  return {
    repartir: abierto && permisos.pagar && permisos.verMontos,
    // Sin ver cuánto sobró no se puede cuadrar la liquidación.
    liquidar: abierto && permisos.pagar && retiro.disponible !== null,
    anular: abierto && permisos.anular,
  };
}
