import type { Novedad } from '../../servicios/novedades.api';

/** Los avisos que trae lo recién guardado, sin repetir (uno por fecha, aunque sean varias personas). */
export const avisosDeLoGuardado = (creadas: readonly Pick<Novedad, 'aviso'>[]): string[] => [
  ...new Set(creadas.flatMap(({ aviso }) => (aviso ? [aviso] : []))),
];

/** Envía y devuelve los avisos de lo guardado; nulo si no se guardó (los errores los reparte `enviar`). */
export async function enviarConAvisos(
  enviar: (accion: () => Promise<unknown>) => Promise<boolean>,
  accion: () => Promise<Pick<Novedad, 'aviso'>[]>,
): Promise<string[] | null> {
  let creadas: Pick<Novedad, 'aviso'>[] = [];
  const guardado = await enviar(async () => (creadas = await accion()));
  return guardado ? avisosDeLoGuardado(creadas) : null;
}
