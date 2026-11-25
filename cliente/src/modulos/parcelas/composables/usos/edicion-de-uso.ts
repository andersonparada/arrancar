import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { ClaveDeUso, DatosDeUso, UsoDeLaParcela } from '../../servicios/usos.api';
import { hoyEnIso } from '../mediciones/edicion-de-medicion';

export const OPCIONES_DE_USO: Record<ClaveDeUso, string> = {
  bosque: 'Bosque',
  cedida_a_terceros: 'Cedida a terceros',
  conservacion: 'Conservación',
  cultivo_anual: 'Cultivo anual',
  cultivo_permanente: 'Cultivo permanente',
  infraestructura: 'Infraestructura',
  pastoreo: 'Pastoreo',
  plantacion_forestal: 'Plantación forestal',
  sin_uso: 'Sin uso',
  otro: 'Otro (escriba el detalle)',
};

/** Lo que muestra cada campo mientras se escribe el cambio de uso. */
export interface EdicionDeUso {
  abierta: boolean;
  uso: ClaveDeUso | null;
  detalle: string;
  desde: string;
  hasta: string;
  licenciaInab: string;
  observaciones: string;
}

/** Un cambio de uso nuevo, desde hoy y sin fecha final (queda vigente). */
export function usoNuevo(abierta = true): EdicionDeUso {
  return { abierta, uso: null, detalle: '', desde: hoyEnIso(), hasta: '', licenciaInab: '', observaciones: '' };
}

/** Lo que se manda al servidor: lo vacío como `null`; el detalle es opcional salvo en «Otro». */
export const datosDeUso = (edicion: EdicionDeUso): DatosDeUso => ({
  uso: edicion.uso as ClaveDeUso, // sin elegir viaja nulo y el servidor dice que falta
  detalle: textoONulo(edicion.detalle),
  desde: edicion.desde,
  hasta: textoONulo(edicion.hasta),
  licenciaInab: textoONulo(edicion.licenciaInab),
  observaciones: textoONulo(edicion.observaciones),
});

/** El día anterior a una fecha `AAAA-MM-DD`, sin pasar por la zona horaria. */
export function diaAnterior(fecha: string): string {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number);
  const anterior = new Date(Date.UTC(anio, mes - 1, dia - 1));
  return anterior.toISOString().slice(0, 10);
}

/** Cómo se llama un período: el uso y, si lo tiene, su detalle («Cultivo permanente: Café»). */
export function nombreDelUso(uso: Pick<UsoDeLaParcela, 'uso' | 'detalle'>): string {
  const nombre = OPCIONES_DE_USO[uso.uso];
  return uso.detalle ? `${uso.uso === 'otro' ? 'Otro' : nombre}: ${uso.detalle}` : nombre;
}

/** La línea de tiempo: del período más reciente al más antiguo. */
export function lineaDeTiempo(usos: readonly UsoDeLaParcela[]): UsoDeLaParcela[] {
  return [...usos].sort((a, b) => b.desde.localeCompare(a.desde));
}

/** El período que sigue abierto (sin fecha final), si hay. */
export const usoVigente = (usos: readonly UsoDeLaParcela[]): UsoDeLaParcela | null =>
  usos.find((uso) => uso.hasta === null) ?? null;

/**
 * Lo que va a pasar al guardar el cambio, para decírselo al operador antes: solo cuando el uso nuevo queda abierto
 * (sin fecha final) y hay uno vigente que empezó antes, el servidor lo cierra la víspera. El resto lo decide el servidor.
 */
export function resumenDelCambio(
  vigente: UsoDeLaParcela | null,
  edicion: Pick<EdicionDeUso, 'desde' | 'hasta'>,
  formatearFecha: (fecha: string) => string,
): string | null {
  if (!vigente || edicion.hasta.trim() !== '' || !edicion.desde || vigente.desde >= edicion.desde) return null;
  const cierre = formatearFecha(diaAnterior(edicion.desde));
  return `${nombreDelUso(vigente)} (desde ${formatearFecha(vigente.desde)}) se cerrará el ${cierre}.`;
}

/** Los avisos del servidor del período que se acaba de abrir (el que tiene el mismo uso y la misma fecha). */
export function avisosDelPeriodo(usos: readonly UsoDeLaParcela[], datos: Pick<DatosDeUso, 'uso' | 'desde'>): string[] {
  return usos.find((uso) => uso.uso === datos.uso && uso.desde === datos.desde)?.avisos ?? [];
}

/** Lo que se pregunta antes de quitar un período. */
export const mensajeDeEliminacionDeUso = (nombre: string, periodo: string, vigente: boolean): string =>
  vigente
    ? `Se quitará ${nombre} (${periodo}), que es el uso vigente: la parcela quedará sin uso registrado desde esa fecha. Úselo solo si lo cargó por error; para un cambio real, registre el uso nuevo.`
    : `Se quitará ${nombre} (${periodo}) del historial. Úselo solo si lo cargó por error.`;
