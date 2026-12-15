import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { DatosTransferencia } from '../../servicios/transferencias.api';

/** El código con que el servidor pide confirmar que el tipo real se aleja de la referencia del día. */
export const CODIGO_DE_DIFERENCIA = 'tipo_real_distinto_de_la_referencia';

/** Si el fallo es la advertencia de que lo escrito se aleja de la referencia. */
export const esAdvertenciaDeDiferencia = (error: unknown): error is ErrorApi =>
  error instanceof ErrorApi && error.codigo === CODIGO_DE_DIFERENCIA;

interface Entrada {
  datos: DatosTransferencia;
  crear: (datos: DatosTransferencia) => Promise<unknown>;
  /** Muestra el mensaje del servidor y devuelve si el usuario lo confirma. */
  confirmar: (mensaje: string) => Promise<boolean>;
}

/**
 * Crea la transferencia; si el servidor advierte que el tipo real se aleja de la referencia del día, enseña su mensaje
 * y, solo si el usuario lo confirma, la crea de nuevo con la confirmación.
 * @returns `true` si quedó creada; `false` si el usuario prefirió revisar los montos.
 */
export async function crearConfirmandoLaDiferencia({ datos, crear, confirmar }: Entrada): Promise<boolean> {
  try {
    await crear(datos);
    return true;
  } catch (error) {
    if (!esAdvertenciaDeDiferencia(error)) throw error;
    if (!(await confirmar(error.message))) return false;
  }
  await crear({ ...datos, confirmarDiferencia: true });
  return true;
}
