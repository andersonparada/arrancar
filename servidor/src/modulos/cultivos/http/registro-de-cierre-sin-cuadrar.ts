import { CierreSinCuadrar } from '../dominio/errores-de-liquidacion.js';

interface Registro {
  error(datos: Record<string, unknown>, mensaje: string): void;
}

/**
 * Un cierre que no cuadra es un fallo de integración que soporte debe ver (decisión 6 del 2026-12-16): se registra en nivel
 * `error` con solo el ciclo, la empresa y el código, nunca con montos ni partes. El error sigue su camino al cliente.
 */
export async function registrandoCierreSinCuadrar<T>(
  registro: Registro,
  entrada: { empresaId: string; cicloId: string },
  trabajo: () => Promise<T>,
): Promise<T> {
  try {
    return await trabajo();
  } catch (error) {
    if (error instanceof CierreSinCuadrar)
      registro.error({ ...entrada, codigo: error.codigo }, 'El cierre del ciclo no cuadra con el auxiliar');
    throw error;
  }
}
