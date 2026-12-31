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
    await apiFacturaElectronica.entenderAnulacion(ventaId);
    await alCambiar();
  });
  return { descarte, ocupado, entender };
}
