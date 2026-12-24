import type { Ciclo } from '../../servicios/ciclos.api';
import type { PedidoDeReporte } from '../../servicios/reportes.api';
import { aFechaIso, type Periodo } from '@/modulos/core/utilidades/periodos-de-reporte';

/** El servidor no arma reportes de más de 366 días. */
const DIAS_ANTES_DE_HOY = 365;

/** Los ciclos que pueden tener rentabilidad, por nombre, con «Todos los ciclos» de primero. */
export function opcionesDeCiclo(ciclos: Ciclo[]): { valor: string | null; texto: string }[] {
  const conMovimiento = ciclos.filter((ciclo) => ciclo.estado === 'en_curso' || ciclo.estado === 'cerrado');
  const porNombre = [...conMovimiento].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return [
    { valor: null, texto: 'Todos los ciclos' },
    ...porNombre.map((ciclo) => ({ valor: ciclo.id, texto: `${ciclo.nombre} (${ciclo.codigo})` })),
  ];
}

/** Desde que empezó el ciclo hasta hoy, sin pasar del año que el reporte admite. */
export function periodoDelCiclo(
  { fechaDeSiembra, fechaDeSiembraPlaneada }: Pick<Ciclo, 'fechaDeSiembra' | 'fechaDeSiembraPlaneada'>,
  hoy: Date,
): Periodo {
  const hasta = aFechaIso(hoy);
  const tope = aFechaIso(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - DIAS_ANTES_DE_HOY));
  const inicio = fechaDeSiembra ?? fechaDeSiembraPlaneada;
  const desde = inicio < tope ? tope : inicio;
  return { desde: desde > hasta ? hasta : desde, hasta };
}

/** Lo que trae la dirección al llegar desde la ficha de un ciclo (`?ciclo=…&desde=…`). */
export function inicioDesdeLaDireccion(consulta: Record<string, unknown>): { cicloId: string | null; desde?: string } {
  const texto = (valor: unknown) => (typeof valor === 'string' && valor !== '' ? valor : undefined);
  return { cicloId: texto(consulta.ciclo) ?? null, desde: texto(consulta.desde) };
}

/** El período y, solo en la rentabilidad, el ciclo elegido. */
export const pedidoDelReporte = (periodo: Periodo, cicloId: string | null): PedidoDeReporte => ({
  ...periodo,
  ...(cicloId && { cicloId }),
});
