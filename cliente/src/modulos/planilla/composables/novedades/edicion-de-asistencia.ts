import type { DatosDeNovedad, Novedad } from '../../servicios/novedades.api';
import type { Trabajador } from '../../servicios/trabajadores.api';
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

/** Las personas activas del grupo (y la localidad, si se eligió), por nombre, con lo que ya se registró ese día. */
export function filasDeAsistencia(
  datos: { trabajadores: Trabajador[]; registradas: Novedad[] },
  filtro: FiltroDeCuadrilla,
): FilaDeAsistencia[] {
  const yaMarcadas = new Map<string, Marca>();
  for (const novedad of datos.registradas) {
    const marca = marcaDeLaNovedad(novedad);
    if (marca) yaMarcadas.set(novedad.trabajadorId, marca);
  }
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
    }));
}

/** Marca a todas las personas que todavía no tienen registro ese día (el caso común: vino toda la cuadrilla). */
export function marcarATodas(filas: FilaDeAsistencia[], marca: Marca): void {
  for (const fila of filas) if (!fila.yaRegistrado) fila.marca = marca;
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
      { trabajadorId: fila.trabajadorId, fecha: captura.fecha, marca: fila.marca, extras: fila.extras },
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

/** Las personas sin marca ni registro: a quienes aún no se les anotó nada ese día. */
export const sinMarcar = (filas: FilaDeAsistencia[]): number => filas.filter((f) => !f.marca && !f.yaRegistrado).length;
