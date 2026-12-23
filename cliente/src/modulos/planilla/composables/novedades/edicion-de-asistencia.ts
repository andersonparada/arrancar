import type { DatosDeNovedad, Novedad } from '../../servicios/novedades.api';
import type { Trabajador } from '../../servicios/trabajadores.api';
import { cobraPorDia, pincelAplica } from './cobro-por-dia';
import { extrasYaRegistrados } from './extras-registrados';
import {
  novedadesDeUnaPersona,
  SIN_EXTRAS,
  type ConceptosDeCaptura,
  type ExtrasDelDia,
  type Marca,
} from './novedades-de-captura';

/** Una persona de la cuadrilla en la lista de asistencia de un día. */
export interface FilaDeAsistencia {
  trabajadorId: string;
  nombre: string;
  marca: Marca | null;
  extras: ExtrasDelDia;
  /** Lo que ya está registrado ese día: la fila no se puede marcar otra vez. */
  yaRegistrado: Marca | null;
  /** Cobra por jornal, destajo o mixto: solo a esas personas se les anota el día; a las de sueldo, solo la falta. */
  cobraPorDia: boolean;
  /** Las horas extra y unidades que ya tiene anotadas ese día. */
  extrasRegistrados: ExtrasDelDia;
  /** La jornada de cuadrilla de la que salió lo registrado ese día: se corrige desde ella. */
  jornadaDeCuadrillaId: string | null;
}

export interface FiltroDeCuadrilla {
  grupoDePagoId: string | null;
  localidadId: string | null;
}

/** La marca que dejó una novedad vigente de día o de ausencia, o `null` si es de otra clase. */
function marcaDeLaNovedad(novedad: Novedad): Marca | null {
  if (novedad.estado !== 'vigente') return null;
  if (novedad.clase === 'ausencia') return 'ausencia';
  if (novedad.clase !== 'dias') return null;
  return Number(novedad.cantidad) === 0.5 ? 'medio' : 'dia';
}

/** La jornada de cuadrilla de la que salió lo registrado de cada persona. */
export const jornadasPorPersona = (registradas: Novedad[]): Map<string, string> =>
  new Map(
    registradas.flatMap((n) =>
      n.estado === 'vigente' && n.jornadaDeCuadrillaId ? [[n.trabajadorId, n.jornadaDeCuadrillaId] as const] : [],
    ),
  );

/** La marca del día o la falta que ya tiene cada persona. */
function marcasRegistradas(registradas: Novedad[]): Map<string, Marca> {
  const marcas = new Map<string, Marca>();
  for (const novedad of registradas) {
    const marca = marcaDeLaNovedad(novedad);
    if (marca) marcas.set(novedad.trabajadorId, marca);
  }
  return marcas;
}

/** Las personas activas del grupo (y la localidad, si se eligió), por nombre, con lo que ya se registró ese día. */
export function filasDeAsistencia(
  datos: { trabajadores: Trabajador[]; registradas: Novedad[] },
  filtro: FiltroDeCuadrilla,
): FilaDeAsistencia[] {
  const yaMarcadas = marcasRegistradas(datos.registradas);
  const extrasPorPersona = extrasYaRegistrados(datos.registradas);
  const deCuadrilla = jornadasPorPersona(datos.registradas);
  return datos.trabajadores
    .filter((t) => t.activo && t.grupoDePagoId === filtro.grupoDePagoId)
    .filter((t) => !filtro.localidadId || t.localidadId === filtro.localidadId)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
    .map((t) => ({
      trabajadorId: t.id,
      nombre: t.nombre,
      marca: null,
      extras: { ...SIN_EXTRAS },
      yaRegistrado: yaMarcadas.get(t.id) ?? null,
      cobraPorDia: cobraPorDia(t),
      extrasRegistrados: extrasPorPersona[t.id] ?? { ...SIN_EXTRAS },
      jornadaDeCuadrillaId: deCuadrilla.get(t.id) ?? null,
    }));
}

/**
 * Marca a las personas que todavía no tienen registro ese día (el caso común: vino toda la cuadrilla). A quien tiene
 * sueldo no se le pone día: ya se le paga por el período.
 */
export function marcarATodas(filas: FilaDeAsistencia[], marca: Marca): void {
  for (const fila of filas) if (!fila.yaRegistrado && pincelAplica(marca, fila.cobraPorDia)) fila.marca = marca;
}

/** Las filas que llevan algo por mandar. */
export const filasConCambios = (filas: FilaDeAsistencia[]): FilaDeAsistencia[] =>
  filas.filter((f) => !f.yaRegistrado && (f.marca || f.extras.horas.trim() || f.extras.unidades.trim()));

export function novedadesDeAsistencia(
  filas: FilaDeAsistencia[],
  captura: { fecha: string; conceptos: ConceptosDeCaptura },
): DatosDeNovedad[] {
  return filasConCambios(filas).flatMap((fila) =>
    novedadesDeUnaPersona(
      {
        trabajadorId: fila.trabajadorId,
        fecha: captura.fecha,
        marca: fila.marca && pincelAplica(fila.marca, fila.cobraPorDia) ? fila.marca : null,
        extras: fila.extras,
      },
      captura.conceptos,
    ),
  );
}

/** El resumen para confirmar: «12 días completos, 2 medios días, 1 falta». */
export function resumenDeAsistencia(filas: FilaDeAsistencia[]): string {
  const cuenta = (marca: Marca) => filasConCambios(filas).filter((f) => f.marca === marca).length;
  const partes = [
    [cuenta('dia'), 'día completo', 'días completos'],
    [cuenta('medio'), 'medio día', 'medios días'],
    [cuenta('ausencia'), 'falta', 'faltas'],
  ] as const;
  return partes
    .filter(([cuantas]) => cuantas > 0)
    .map(([cuantas, uno, varios]) => `${cuantas} ${cuantas === 1 ? uno : varios}`)
    .join(', ');
}

/** Las personas que cobran por día y no tienen marca ni registro: a quienes aún no se les anotó nada ese día. */
export const sinMarcar = (filas: FilaDeAsistencia[]): number =>
  filas.filter((f) => f.cobraPorDia && !f.marca && !f.yaRegistrado).length;
