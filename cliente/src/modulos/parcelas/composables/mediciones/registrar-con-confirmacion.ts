import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { DatosDeMedicion } from '../../servicios/parcelas.api';

export const PREGUNTA_DE_REEMPLAZO = {
  titulo: '¿Reemplazar la medición exacta?',
  mensaje:
    'La superficie que rige viene de la escritura o del plano del agrimensor, y esta es menos exacta. Si continúa, la parcela usará la nueva cifra desde su fecha. La anterior queda en el historial y puede volver anulando la nueva. El título registral no cambia.',
  textoConfirmar: 'Reemplazar',
  peligroso: true,
};

export interface PasosDeRegistro {
  registrar: (datos: DatosDeMedicion) => Promise<unknown>;
  confirmar: (pregunta: typeof PREGUNTA_DE_REEMPLAZO) => Promise<boolean>;
}

const pideConfirmacion = (error: unknown): boolean =>
  error instanceof ErrorApi && error.codigo === 'medicion_reemplaza_plano';

/**
 * Registra la medición; si el servidor dice que reemplazaría a la de escritura o plano, pregunta antes de repetirla.
 * @returns `false` si la persona decidió no reemplazarla.
 */
export async function registrarConfirmando(datos: DatosDeMedicion, pasos: PasosDeRegistro): Promise<boolean> {
  try {
    await pasos.registrar(datos);
    return true;
  } catch (error) {
    if (!pideConfirmacion(error)) throw error;
    if (!(await pasos.confirmar(PREGUNTA_DE_REEMPLAZO))) return false;
    await pasos.registrar({ ...datos, confirmaReemplazo: true });
    return true;
  }
}
