import { esDeDiasAnteriores } from '../../../../dominio/reportes-de-ventas/anulaciones-de-dias-anteriores.js';
import type { AvisoDeAnulacionDelPasado } from '../../../puertos/puertos-de-tramites-fel.js';
import type { Anulacion } from '../anulacion/ejecucion-de-la-anulacion.js';

/** Se avisa al pedirla, que es cuando alguien decide deshacer lo de otro día. */
export async function avisarSiEsDelPasado(
  { avisoDelPasado }: { avisoDelPasado: AvisoDeAnulacionDelPasado },
  { operador, venta, motivo, hoy }: Anulacion,
): Promise<void> {
  if (esDeDiasAnteriores({ fecha: venta.fecha, hoy })) await avisoDelPasado.avisar(operador, venta, motivo);
}
