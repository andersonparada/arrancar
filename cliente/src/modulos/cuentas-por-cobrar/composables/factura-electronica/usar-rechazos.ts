import { apiFacturaElectronica } from '../../servicios/factura-electronica.api';
import { usarAccion } from './usar-accion';
import { usarDescarte } from './usar-descarte';

/** «No la voy a repetir» de una devolución y «Entendido» de una anulación que la SAT no aceptó. */
export function usarRechazos(ventaId: string, alCambiar: () => Promise<void>) {
  const descarte = usarDescarte({
    preguntaPorBodega: true,
    descartar: ({ motivo, mercaderiaEnBodega }) =>
      apiFacturaElectronica.descartarDevolucion(ventaId, { motivo, mercaderiaEnBodega: mercaderiaEnBodega === 'si' }),
    alDescartar: alCambiar,
  });
  const { ocupado, hacer: entender } = usarAccion(async () => {
    // Si ya lo atendió otra persona, se relee igual: el botón no debe seguir a la vista.
    try {
      await apiFacturaElectronica.entenderAnulacion(ventaId);
    } finally {
      await alCambiar();
    }
  });
  return { descarte, ocupado, entender };
}
