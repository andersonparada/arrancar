interface VacioDeCuadrillas {
  titulo: string;
  descripcion: string;
  pedirA?: 'cuenta';
}

/**
 * Lo que se dice cuando no sale ninguna cuadrilla. Quien no ve todas las localidades puede no ver las que sí hay: el
 * remedio es que le asignen la suya, no crear otra.
 */
export function vacioDeCuadrillas(veTodas: boolean, siNoHay: string): VacioDeCuadrillas {
  // A quien ve todas, `pedirA` le dice a quién acudir; al resto ya se lo dice la descripción.
  if (veTodas) return { titulo: 'Todavía no hay cuadrillas', descripcion: siNoHay, pedirA: 'cuenta' };
  return {
    titulo: 'No ve ninguna cuadrilla',
    descripcion:
      'Puede que todavía no haya, o que no tenga asignada su localidad o su grupo de pago: pídalo a quien administra los usuarios.',
  };
}

/** Ve todas las cuadrillas solo quien ve todas las localidades y todos los grupos de pago: la tabla limita por los dos. */
export const veTodasLasCuadrillas = (puede: (permiso: string) => boolean): boolean =>
  puede('empresas.localidades.ver-todas') && puede('planilla.grupos-de-pago.ver-todos');
