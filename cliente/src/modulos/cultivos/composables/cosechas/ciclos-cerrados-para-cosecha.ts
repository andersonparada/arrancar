import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { CicloCerradoParaSubproducto, CicloParaLabor } from '../../servicios/catalogos-de-cultivos.api';

/** Una opción del selector de ciclo, con el grupo en que se muestra. */
export type OpcionDeCicloParaCosecha = OpcionDeRegistro & { grupo?: string };

export const GRUPO_EN_CURSO = 'En curso';
export const GRUPO_CERRADOS = 'Cerrados (solo subproductos)';

/** El último día en que un ciclo cerrado recibe subproductos: la fecha del cierre más los días de la configuración. */
export function fechaLimiteDeSubproducto(fechaDeCierre: string, dias: number): string {
  const fecha = new Date(`${fechaDeCierre}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

const porTexto = (a: OpcionDeRegistro, b: OpcionDeRegistro): number => a.texto.localeCompare(b.texto, 'es');

/**
 * Los ciclos que se pueden elegir al cosechar. Los cerrados (solo si el servidor los ofrece) van en su propio grupo,
 * por nombre, con hasta cuándo se puede anotar su subproducto; el grupo de los ciclos en curso solo se rotula cuando
 * hay cerrados con quienes no confundirlo.
 */
export function opcionesDeCiclosParaCosecha(
  ciclos: CicloParaLabor[],
  cerrados: CicloCerradoParaSubproducto[],
  diasDeVentana: number,
): OpcionDeCicloParaCosecha[] {
  const grupo = (nombre: string) => (cerrados.length ? { grupo: nombre } : {});
  const enCurso = ciclos
    .filter(({ estado }) => estado === 'en_curso')
    .map(({ id, codigo, nombre }) => ({ valor: id, texto: `${codigo} · ${nombre}`, ...grupo(GRUPO_EN_CURSO) }))
    .sort(porTexto);
  const cerradosOrdenados = cerrados
    .map(({ id, codigo, nombre, fechaDeCierre }) => ({
      valor: id,
      texto: `${codigo} · ${nombre} · se puede anotar hasta el ${formatearFecha(fechaLimiteDeSubproducto(fechaDeCierre, diasDeVentana))}`,
      grupo: GRUPO_CERRADOS,
    }))
    .sort(porTexto);
  return [{ valor: null, texto: 'Elija el ciclo' }, ...enCurso, ...cerradosOrdenados];
}

/** La nota bajo el selector cuando el ciclo elegido ya está cerrado; vacía si no lo está. */
export function notaDeCicloCerrado(
  cicloId: string | null,
  cerrados: CicloCerradoParaSubproducto[],
  diasDeVentana: number,
): string {
  const ciclo = cerrados.find(({ id }) => id === cicloId);
  if (!ciclo) return '';
  const hasta = formatearFecha(fechaLimiteDeSubproducto(ciclo.fechaDeCierre, diasDeVentana));
  return `Este ciclo está cerrado: solo se anotan sus subproductos (el rastrojo, por ejemplo), hasta el ${hasta}. Quedan fuera del costo del ciclo.`;
}
