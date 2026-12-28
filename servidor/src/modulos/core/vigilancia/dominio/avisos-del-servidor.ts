export interface UmbralesDeVigilancia {
  discoAvisoPorcentaje: number;
  discoUrgentePorcentaje: number;
  certificadoDias: number;
  relojMinutos: number;
}

export interface OcupacionDelDisco {
  porcentaje: number;
  bytesLibres: number;
}

/** `vigilado: false` si esta instalación no tiene certificado que mirar; `vence: null` si no se pudo leer. */
export type LecturaDelCertificado = { vigilado: false } | { vigilado: true; vence: Date | null };

export interface Mediciones {
  disco: OcupacionDelDisco | null;
  certificado: LecturaDelCertificado;
  /** La hora que dice tener el aparato de quien pregunta. */
  horaDelAparato: Date | null;
}

export type AvisoDelServidor =
  | { tipo: 'disco'; urgente: boolean; porcentaje: number; gigasLibres: number }
  | { tipo: 'certificado'; vence: Date; dias: number }
  | { tipo: 'certificado_ilegible' }
  | { tipo: 'reloj'; minutos: number };

const MILISEGUNDOS_POR_DIA = 86_400_000;
const BYTES_POR_GIGA = 1024 ** 3;

function avisoDeDisco(disco: OcupacionDelDisco | null, umbrales: UmbralesDeVigilancia): AvisoDelServidor | null {
  if (!disco) return null;
  const urgente = disco.porcentaje >= umbrales.discoUrgentePorcentaje;
  if (!urgente && disco.porcentaje < umbrales.discoAvisoPorcentaje) return null;
  const gigasLibres = Math.floor((disco.bytesLibres / BYTES_POR_GIGA) * 10) / 10;
  return { tipo: 'disco', urgente, porcentaje: disco.porcentaje, gigasLibres };
}

/** `dias` son los días completos que faltan; negativo si ya venció. */
function avisoDeCertificado(lectura: LecturaDelCertificado, limite: number, ahora: Date): AvisoDelServidor | null {
  if (!lectura.vigilado) return null;
  if (!lectura.vence) return { tipo: 'certificado_ilegible' };
  const faltan = (lectura.vence.getTime() - ahora.getTime()) / MILISEGUNDOS_POR_DIA;
  return faltan > limite ? null : { tipo: 'certificado', vence: lectura.vence, dias: Math.floor(faltan) };
}

function avisoDeReloj(aparato: Date | null, tolerancia: number, ahora: Date): AvisoDelServidor | null {
  if (!aparato) return null;
  const minutos = Math.round(Math.abs(ahora.getTime() - aparato.getTime()) / 60_000);
  return minutos > tolerancia ? { tipo: 'reloj', minutos } : null;
}

/** Lo que hay que avisar del servidor; sin avisos, está bien. */
export function avisosDelServidor(
  mediciones: Mediciones,
  umbrales: UmbralesDeVigilancia,
  ahora: Date,
): AvisoDelServidor[] {
  return [
    avisoDeDisco(mediciones.disco, umbrales),
    avisoDeCertificado(mediciones.certificado, umbrales.certificadoDias, ahora),
    avisoDeReloj(mediciones.horaDelAparato, umbrales.relojMinutos, ahora),
  ].filter((aviso) => aviso !== null);
}
