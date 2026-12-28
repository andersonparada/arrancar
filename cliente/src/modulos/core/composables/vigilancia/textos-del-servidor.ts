import type { AvisoDelServidor } from '../../servicios/vigilancia.api';
import { formatearFecha } from '../../utilidades/formato';

type Tipo = AvisoDelServidor['tipo'];
type Frases = { [T in Tipo]: (aviso: Extract<AvisoDelServidor, { tipo: T }>) => string };

const duracion = (minutos: number) => (minutos < 120 ? `${minutos} minutos` : `${Math.round(minutos / 60)} horas`);

function cuandoVence(vence: string, dias: number): string {
  if (dias < 0) return `venció el ${formatearFecha(vence)}`;
  const faltan = { 0: 'hoy', 1: 'mañana' }[dias] ?? `en ${dias} días`;
  return `vence ${faltan}, ${formatearFecha(vence)}`;
}

const FRASES: Frases = {
  atencion: () => 'Soporte tiene que revisarlo.',
  disco: ({ urgente, porcentaje, gigasLibres }) => {
    const ocupado = `${porcentaje} % ocupado, quedan ${gigasLibres} GB`;
    return urgente
      ? `Urgente: el disco del servidor está casi lleno (${ocupado}). Si se llena, ya no se puede guardar nada. Hay que liberar espacio hoy mismo.`
      : `El disco del servidor se está llenando (${ocupado}). Hay que liberar espacio o ampliarlo.`;
  },
  certificado: ({ vence, dias }) =>
    `El certificado de seguridad del sitio ${cuandoVence(vence, dias)}. Si vence, nadie podrá entrar. Revise que el servidor tenga internet.`,
  certificado_ilegible: () => 'No se pudo revisar el certificado de seguridad del sitio. Revise el servicio «caddy».',
  reloj: ({ minutos }) =>
    `La hora de este aparato y la del servidor difieren ${duracion(minutos)}. Ponga este aparato en hora automática; si el aviso sigue, hay que corregir la hora del servidor.`,
};

/** La frase de cada aviso: qué pasa y qué hacer. */
export function fraseDelAviso(aviso: AvisoDelServidor): string {
  return (FRASES[aviso.tipo] as (cual: AvisoDelServidor) => string)(aviso);
}
