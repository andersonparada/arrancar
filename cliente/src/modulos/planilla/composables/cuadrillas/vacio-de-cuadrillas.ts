/**
 * Lo que se dice cuando no sale ninguna cuadrilla. Quien no ve todas las localidades puede no ver las que sí hay: el
 * remedio es que le asignen la suya, no crear otra.
 */
export function vacioDeCuadrillas(veTodas: boolean, siNoHay: string): { titulo: string; descripcion: string } {
  if (veTodas) return { titulo: 'Todavía no hay cuadrillas', descripcion: siNoHay };
  return {
    titulo: 'No ve ninguna cuadrilla',
    descripcion:
      'Puede que todavía no haya, o que no tenga asignada su localidad o su grupo de pago: pídalo a quien administra los usuarios.',
  };
}
