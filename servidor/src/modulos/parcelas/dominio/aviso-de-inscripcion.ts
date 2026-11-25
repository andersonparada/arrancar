import type { ClaseDeContrato, TipoDeDocumentoDeContrato } from './datos-de-contrato.js';

/** Lo del contrato que decide si debe inscribirse en el registro. */
export interface ContratoParaElAviso {
  clase: ClaseDeContrato;
  inscrito: boolean;
  fechaDeInicio: string;
  fechaDeFin: string | null;
  prorrogaAutomatica: boolean;
  mesesDeRentaAnticipada: number;
  tipoDeDocumento: TipoDeDocumentoDeContrato | null;
}

/** Los dos umbrales de la configuración de instalación (por omisión, 36 y 12 meses). */
export interface UmbralesDeInscripcion {
  mesesParaInscribir: number;
  mesesDeAnticipo: number;
}

/** Qué dice el aviso: si debe inscribirse, si conviene revisarlo (aviso suave) y los textos para mostrar. */
export interface AvisoDeInscripcion {
  debeInscribirse: boolean;
  revisar: boolean;
  mensajes: string[];
}

const SIN_AVISO: AvisoDeInscripcion = { debeInscribirse: false, revisar: false, mensajes: [] };

/** Suma meses a una fecha `AAAA-MM-DD`; si el día no existe en el mes de llegada, queda el último (como PostgreSQL). */
export function sumarMeses(fecha: string, meses: number): string {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number);
  const total = anio * 12 + (mes - 1) + meses;
  const nuevoAnio = Math.floor(total / 12);
  const nuevoMes = (total % 12) + 1;
  const ultimoDia = new Date(Date.UTC(nuevoAnio, nuevoMes, 0)).getUTCDate();
  const texto = (numero: number, largo: number) => String(numero).padStart(largo, '0');
  return `${texto(nuevoAnio, 4)}-${texto(nuevoMes, 2)}-${texto(Math.min(dia, ultimoDia), 2)}`;
}

const COMO_ARRIENDO: ReadonlySet<ClaseDeContrato> = new Set(['arrendamiento', 'aparceria']);

/** Usufructo siempre (derecho real); arrendamiento y aparcería por plazo (por fecha: el fin es el último día) o anticipo. */
function debeInscribirse(contrato: ContratoParaElAviso, umbrales: UmbralesDeInscripcion): boolean {
  if (contrato.clase === 'usufructo') return true;
  if (!COMO_ARRIENDO.has(contrato.clase)) return false;
  const largo =
    contrato.fechaDeFin !== null &&
    contrato.fechaDeFin >= sumarMeses(contrato.fechaDeInicio, umbrales.mesesParaInscribir);
  return largo || contrato.mesesDeRentaAnticipada > umbrales.mesesDeAnticipo;
}

/** Indefinido, o con prórroga automática y ya pasó del plazo: la ley habla del plazo pactado y estos se escapan. */
function convieneRevisar(
  contrato: ContratoParaElAviso,
  ctx: { hoy: string; umbrales: UmbralesDeInscripcion },
): boolean {
  if (!COMO_ARRIENDO.has(contrato.clase)) return false;
  if (contrato.fechaDeFin === null) return true;
  const limite = sumarMeses(contrato.fechaDeInicio, ctx.umbrales.mesesParaInscribir);
  return contrato.prorrogaAutomatica && ctx.hoy > limite;
}

/**
 * El aviso de inscripción (CC arts. 1125 y 1576; `docs/modulos/diseno-parcelas.md` §3.5). Nunca bloquea: no inscribir
 * hace que el contrato no se pueda oponer a terceros, no lo anula. Un contrato inscrito, o un comodato, no avisa.
 */
export function avisoDeInscripcion(
  contrato: ContratoParaElAviso,
  ctx: { hoy: string; umbrales: UmbralesDeInscripcion },
): AvisoDeInscripcion {
  if (contrato.inscrito) return SIN_AVISO;
  if (debeInscribirse(contrato, ctx.umbrales)) {
    const mensajes = ['Este contrato debe inscribirse en el registro: sin inscripción no se puede oponer a terceros.'];
    if (contrato.tipoDeDocumento !== 'escritura_publica') {
      mensajes.push('Un contrato que debe inscribirse tiene que constar en escritura pública.');
    }
    return { debeInscribirse: true, revisar: false, mensajes };
  }
  if (convieneRevisar(contrato, ctx)) {
    return { debeInscribirse: false, revisar: true, mensajes: ['Revise si debe inscribirse.'] };
  }
  return SIN_AVISO;
}
