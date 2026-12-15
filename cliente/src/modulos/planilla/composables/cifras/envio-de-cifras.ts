import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiCifrasDeLaLey, type CuerpoDeCifra, type TablaDeCifra } from '../../servicios/cifras-de-la-ley.api';
import type { ContextoDeAlta } from './contexto-de-alta';
import { fechaDeHoy } from './fecha-de-hoy';

export const SIN_CONTEXTO: ContextoDeAlta = { hoy: [], historial: [] };

/**
 * Envía los cuerpos uno por uno (la escala son varias filas). Si uno falla, dice cuántos ya quedaron cargados: el
 * servidor no tiene una carga en lote, y repetir los que faltan con la misma vigencia los agrega.
 */
export async function enviarCuerpos(tabla: TablaDeCifra, cuerpos: CuerpoDeCifra[]): Promise<void> {
  if (tabla !== 'suspension') {
    await apiCifrasDeLaLey.agregar(tabla, cuerpos[0] ?? {});
    return;
  }
  for (const [indice, cuerpo] of cuerpos.entries()) {
    try {
      await apiCifrasDeLaLey.agregar(tabla, cuerpo);
    } catch (error) {
      throw new Error(textoDelFallo(error, indice, cuerpos.length), { cause: error });
    }
  }
}

/** El error de un escalón dicho en una sola frase (los errores por campo del servidor no caben en una fila de la lista). */
function textoDelFallo(error: unknown, indice: number, total: number): string {
  const motivo =
    error instanceof ErrorApi && error.erroresCampos.length > 0
      ? error.erroresCampos.map((e) => e.mensaje).join(' ')
      : error instanceof Error
        ? error.message
        : 'Ocurrió un error inesperado.';
  const cargados =
    indice === 0
      ? ''
      : ` Ya se cargaron ${indice} de ${total} escalones y la escala quedó incompleta: vuelva a abrir «Cargar escala nueva» y escriba los que faltan con la misma vigencia y la misma fuente.`;
  return `Escalón ${indice + 1}: ${motivo}${cargados}`;
}

/** Lo que rige hoy y el historial de la tabla, para avisar antes de cargar. */
export async function traerContexto(tabla: TablaDeCifra): Promise<ContextoDeAlta> {
  const [hoy, historial] = await Promise.all([
    apiCifrasDeLaLey.listar(tabla, fechaDeHoy()),
    apiCifrasDeLaLey.listar(tabla),
  ]);
  return { hoy, historial } as ContextoDeAlta;
}
