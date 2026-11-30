/** Aviso tras eliminar una conciliación: en una tarjeta se reabre el corte; en las demás, el mes. */
export function avisoDeEliminacion(esTarjeta: boolean): string {
  return esTarjeta
    ? 'Conciliación eliminada: el corte vuelve a quedar sin conciliar.'
    : 'Conciliación eliminada: el mes vuelve a estar abierto.';
}

/** Explicación de la ventana de eliminar una conciliación. */
export function textoDeEliminacion(esTarjeta: boolean): string {
  return esTarjeta
    ? 'Solo se elimina la última: el corte vuelve a quedar sin conciliar. Esta acción no se puede deshacer.'
    : 'Solo se elimina la última: el mes vuelve a estar abierto. Esta acción no se puede deshacer.';
}

/** Qué decir cuando una cuenta todavía no tiene conciliaciones (`undefined` si basta el texto general). */
export function descripcionDelVacio(esTarjeta: boolean, hayPeriodoPorConciliar: boolean): string | undefined {
  if (esTarjeta) return 'Registre el corte de su estado de cuenta y concílielo desde su tarjeta.';
  return hayPeriodoPorConciliar ? undefined : 'No hay movimientos ni saldo inicial por conciliar.';
}
