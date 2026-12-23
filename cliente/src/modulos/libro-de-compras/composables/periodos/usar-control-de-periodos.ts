import { apiPeriodos } from '../../servicios/periodos.api';
import { CONTROL_DE_PERIODOS as textos } from '../../textos-de-periodos';
import { usarAccionConMotivo } from '../retenciones/usar-accion-con-motivo';

/**
 * El bloqueo de períodos declarados: encenderlo y apagarlo piden el motivo en una ventana que dice qué va a pasar.
 * `alTerminar` vuelve a pedir lo que la pantalla muestre.
 */
export function usarControlDePeriodos(alTerminar: () => Promise<void>) {
  const encendido = usarAccionConMotivo(
    (_: true, motivo: string) => apiPeriodos.encenderControl(motivo),
    alTerminar,
    textos.avisoEncendido,
  );
  const apagado = usarAccionConMotivo(
    (_: true, motivo: string) => apiPeriodos.apagarControl(motivo),
    alTerminar,
    textos.avisoApagado,
  );

  return { encendido, apagado };
}
