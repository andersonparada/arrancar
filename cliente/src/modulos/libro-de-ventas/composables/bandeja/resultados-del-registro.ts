import { preguntaDe } from '@/modulos/core/utilidades/ventas-anotadas';
import type { ErrorDeFila, ResultadoDeRegistro } from '../../servicios/dte-emitidos.api';
import { COMO_CORREGIR } from '../../textos-de-la-bandeja';

export type FilaRegistrada = Extract<ResultadoDeRegistro, { documentoId: string }>;
export type FilaConError = { id: string; error: ErrorDeFila };

const esDeError = (resultado: ResultadoDeRegistro): resultado is FilaConError => 'error' in resultado;

/** Separa lo registrado, lo que espera saber si es de una venta ya anotada y lo que quedó pendiente con su error. */
export function separarResultados(resultados: readonly ResultadoDeRegistro[]) {
  const pendientes = resultados.filter(esDeError);
  return {
    registradas: resultados.filter((resultado): resultado is FilaRegistrada => !esDeError(resultado)),
    porContestar: pendientes.filter(({ error }) => preguntaDe(error) !== null),
    conError: pendientes.filter(({ error }) => preguntaDe(error) === null),
  };
}

/** El error de una fila con lo que debe hacer el usuario; el servidor explica el problema, aquí se agrega el camino. */
export function textoDelError({ codigo, mensaje }: ErrorDeFila): string {
  const como = COMO_CORREGIR[codigo];
  return como ? `${mensaje} ${como}` : mensaje;
}

/** Texto de lo que se registró al terminar. */
export const textoDeRegistrados = (cantidad: number): string =>
  cantidad === 1 ? 'Se registró 1 documento.' : `Se registraron ${cantidad} documentos.`;

/** Un aviso del servidor y los documentos a los que se refiere. */
export interface AvisoAgrupado {
  aviso: string;
  titulos: string[];
}

/** Los avisos de las filas registradas sin repetir: cada texto una vez, con los documentos que lo trajeron. */
export function agruparAvisos(
  registradas: readonly { id: string; avisos: readonly string[] }[],
  titulos: ReadonlyMap<string, string>,
): AvisoAgrupado[] {
  const grupos = new Map<string, string[]>();
  for (const { id, avisos } of registradas) {
    for (const aviso of new Set(avisos)) {
      grupos.set(aviso, [...(grupos.get(aviso) ?? []), titulos.get(id) ?? id]);
    }
  }
  return [...grupos].map(([aviso, lista]) => ({ aviso, titulos: lista }));
}
