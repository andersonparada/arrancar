import { FallaDeSalida, type RespuestaSaliente } from '../../../core/compartido/aplicacion/cliente-http-saliente.js';
import type {
  AccesoFel,
  Certificado,
  Incierto,
  ResultadoDeLaConsulta,
} from '../../aplicacion/puertos/certificador-fel.js';

/** Lo que una clase entendió del cuerpo de la respuesta; `null` si no lo reconoce. */
export type RespuestaLeida =
  | { certificado: Partial<Omit<Certificado, 'resultado' | 'respuesta'>> }
  | { error: { codigo: string; mensaje: string } }
  | { estado: 'no_existe' | 'rechazado_por_la_sat' };

export interface ReglasDeRespuesta {
  rechazosConocidos: readonly string[];
  codigosDeCredencial: readonly string[];
  leer(cuerpo: Buffer): RespuestaLeida | null;
}

export const incierto = (motivo: string, respuesta: RespuestaSaliente | null = null): Incierto => ({
  resultado: 'incierto',
  motivo,
  respuesta: respuesta?.cuerpo ?? null,
  reintentarEnSegundos: respuesta?.reintentarEnSegundos ?? null,
});

/** El error original nunca pasa: puede repetir cabeceras o la dirección. */
export function clasificarFalla(error: unknown): ResultadoDeLaConsulta {
  if (!(error instanceof FallaDeSalida)) return incierto('error_inesperado');
  if (error.alcance === 'no_llego') return { resultado: 'no_llego', motivo: error.motivo };
  return incierto(error.motivo);
}

/** Quita las credenciales y los caracteres de control de un mensaje del certificador, y lo recorta. */
export function depurarMensaje(mensaje: string, { credenciales }: AccesoFel): string {
  const sinSecretos = Object.values(credenciales).reduce((texto, secreto) => {
    const valor = secreto.revelar();
    return valor ? texto.replaceAll(valor, '[oculto]') : texto;
  }, mensaje);
  return sinSecretos.replace(/\p{Cc}+/gu, ' ').slice(0, 500);
}

function leerSinFallar(reglas: ReglasDeRespuesta, cuerpo: Buffer): RespuestaLeida | null {
  try {
    return reglas.leer(cuerpo);
  } catch {
    return null;
  }
}

interface Llegada {
  respuesta: RespuestaSaliente;
  reglas: ReglasDeRespuesta;
  acceso: AccesoFel;
}

function negado({ codigo, mensaje }: { codigo: string; mensaje: string }, llegada: Llegada): ResultadoDeLaConsulta {
  const { respuesta, reglas, acceso } = llegada;
  const datos = { codigo, mensaje: depurarMensaje(mensaje, acceso), respuesta: respuesta.cuerpo };
  if (reglas.codigosDeCredencial.includes(codigo)) return { resultado: 'credenciales_invalidas', ...datos };
  if (reglas.rechazosConocidos.includes(codigo)) return { resultado: 'rechazado', ...datos };
  return incierto('codigo_desconocido', respuesta);
}

const exitoso = ({ estado }: RespuestaSaliente) => estado >= 200 && estado < 300;

/** Solo lo que se reconoce con certeza deja de ser incierto (§3.3). */
export function clasificarRespuesta(llegada: Llegada): ResultadoDeLaConsulta {
  const { respuesta, reglas } = llegada;
  if (respuesta.estado >= 500 || respuesta.estado === 429) return incierto(`estado_${respuesta.estado}`, respuesta);
  const leida = leerSinFallar(reglas, respuesta.cuerpo);
  if (leida && 'error' in leida) return negado(leida.error, llegada);
  if (!leida || !exitoso(respuesta)) return incierto('respuesta_no_reconocida', respuesta);
  if ('estado' in leida) return { resultado: leida.estado };
  const vacio = { autorizacion: null, serie: null, numero: null, xml: null };
  return { resultado: 'certificado', ...vacio, ...leida.certificado, respuesta: respuesta.cuerpo };
}
