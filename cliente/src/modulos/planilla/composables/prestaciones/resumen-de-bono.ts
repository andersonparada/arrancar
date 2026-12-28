/** La pantalla «Bono 14»: el período, quién está en qué estado y lo que se dice antes de preparar. Sin Vue. */
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { GrupoDelBono, PersonaDelBono, PersonaFuera, ResumenDelBono } from '../../servicios/prestaciones.api';
import { aCentavos, deCentavos } from '../novedades/centavos-de-captura';

const anioDe = (fecha: string): number => Number(fecha.slice(0, 4));
const periodoDe = (anio: number): string => `${anio}-07-01`;
const nombreDelPeriodo = (periodo: string): string => `Julio ${anioDe(periodo)} a junio ${anioDe(periodo) + 1}`;

/** El que se paga en julio de este año: antes de julio está en curso; después, es el que acaba de cerrar. */
export const periodoPorOmision = (hoy: string): string => periodoDe(anioDe(hoy) - 1);

/** El de este año, el anterior y, de julio en adelante, el que ya empezó. */
export function opcionesDePeriodo(hoy: string): { valor: string; texto: string }[] {
  const anio = anioDe(hoy);
  const enCurso = hoy >= periodoDe(anio) ? [anio] : [];
  return [...enCurso, anio - 1, anio - 2].map((inicio) => ({
    valor: periodoDe(inicio),
    texto: nombreDelPeriodo(periodoDe(inicio)),
  }));
}

export type Filtro = 'todas' | 'por_corregir' | 'listas' | 'no_entran';

export type Categoria = Exclude<Filtro, 'todas'>;

export function categoriaDe({ estado, porCorregir }: PersonaDelBono): Categoria {
  if (estado !== 'por_pagar') return 'no_entran';
  return porCorregir ? 'por_corregir' : 'listas';
}

const PRIORIDAD: Record<Categoria, number> = { por_corregir: 0, listas: 1, no_entran: 2 };
const conAvisos = (persona: PersonaDelBono): number => (persona.avisos.length > 0 ? 0 : 1);

/** Primero lo que hay que corregir, luego lo que tiene avisos; dentro, por nombre. */
export const ordenarPersonas = (personas: readonly PersonaDelBono[]): PersonaDelBono[] =>
  [...personas].sort(
    (a, b) =>
      PRIORIDAD[categoriaDe(a)] - PRIORIDAD[categoriaDe(b)] ||
      conAvisos(a) - conAvisos(b) ||
      a.nombre.localeCompare(b.nombre, 'es'),
  );

const todasLasPersonas = (grupos: readonly GrupoDelBono[]): PersonaDelBono[] =>
  grupos.flatMap(({ personas }) => personas);

const enUnGrupo = (grupos: readonly GrupoDelBono[]): Set<string> =>
  new Set(todasLasPersonas(grupos).map(({ trabajadorId }) => trabajadorId));

/** Quien ya sale en un grupo y además tuvo una relación que terminó antes: se dice que eso es de la anterior. */
export function fueraDeLaPlanilla({ grupos, fuera }: ResumenDelBono): PersonaFuera[] {
  const dentro = enUnGrupo(grupos);
  return fuera.map((persona) =>
    dentro.has(persona.trabajadorId)
      ? { ...persona, detalle: `Por su relación anterior. ${persona.detalle}` }
      : persona,
  );
}

export function cuentasDelResumen({ grupos, fuera }: ResumenDelBono): Record<Filtro, number> {
  const dentro = enUnGrupo(grupos);
  const soloFuera = fuera.filter(({ trabajadorId }) => !dentro.has(trabajadorId)).length;
  const cuentas = { todas: 0, por_corregir: 0, listas: 0, no_entran: soloFuera };
  for (const persona of todasLasPersonas(grupos)) cuentas[categoriaDe(persona)] += 1;
  cuentas.todas = cuentas.por_corregir + cuentas.listas + cuentas.no_entran;
  return cuentas;
}

/** Los grupos con las personas del filtro; con uno puesto, los que no tienen ninguna no salen. */
export function gruposDelFiltro(grupos: readonly GrupoDelBono[], filtro: Filtro): GrupoDelBono[] {
  return grupos.flatMap((grupo) => {
    const personas = ordenarPersonas(grupo.personas.filter((p) => filtro === 'todas' || categoriaDe(p) === filtro));
    return filtro !== 'todas' && personas.length === 0 ? [] : [{ ...grupo, personas }];
  });
}

const porPagar = (grupos: readonly GrupoDelBono[]): PersonaDelBono[] =>
  todasLasPersonas(grupos).filter(({ estado }) => estado === 'por_pagar');

/** La suma de lo que falta pagar; `null` si quien mira no ve montos. */
export function totalPorPagar({ grupos }: ResumenDelBono): string | null {
  const montos = porPagar(grupos).map(({ aPagar }) => aPagar);
  if (montos.some((monto) => monto === null)) return null;
  return deCentavos(montos.reduce((suma, monto) => suma + aCentavos(monto!), 0));
}

const estaAbierta = ({ estado }: { estado: string }): boolean => estado === 'borrador' || estado === 'calculada';

/** Las planillas del período que siguen sin aprobar ni descartar. */
export const planillasSinAprobar = ({ grupos }: ResumenDelBono) =>
  grupos.flatMap(({ planillas }) => planillas.filter(estaAbierta));

/** Hay a quién pagar y el período ya cerró. */
export const sePuedePreparar = (resumen: ResumenDelBono): boolean =>
  !resumen.estimado && porPagar(resumen.grupos).length > 0;

/** El último día que manda la ley para pagar el Bono 14 del período. */
export const plazoDelPeriodo = (periodo: string): string => `${anioDe(periodo) + 1}-07-15`;

export interface LoQueSeVaAPreparar {
  planillas: number;
  personas: number;
  /** `null` si quien mira no ve montos. */
  total: string | null;
  porCorregir: number;
  /** Ya hay planillas sin aprobar: se vuelven a calcular. */
  seRecalculan: number;
  gruposFueraDeAlcance: string[];
}

export function loQueSeVaAPreparar(resumen: ResumenDelBono): LoQueSeVaAPreparar {
  const conPago = resumen.grupos.filter((grupo) => porPagar([grupo]).length > 0);
  const personas = porPagar(conPago);
  return {
    planillas: conPago.length,
    personas: personas.length,
    total: totalPorPagar(resumen),
    porCorregir: personas.filter(({ porCorregir }) => porCorregir).length,
    seRecalculan: planillasSinAprobar(resumen).length,
    gruposFueraDeAlcance: resumen.grupos.filter((g) => g.fueraDeAlcance).map(({ nombre }) => nombre),
  };
}

const plural = (n: number, uno: string, varios: string): string => `${n} ${n === 1 ? uno : varios}`;

export function textoDeLoQueSeVaAPreparar({ planillas, personas, total }: LoQueSeVaAPreparar): string {
  const cuanto = total === null ? '' : ` por ${formatearMonto(total)}`;
  const cuantas = plural(planillas, 'planilla', 'planillas');
  const verbo = planillas === 1 ? 'Se calcula' : 'Se calculan';
  return `${verbo} ${cuantas}, una por grupo de pago, con ${plural(personas, 'persona', 'personas')}${cuanto}.`;
}

/** Por qué todavía no se puede preparar; `null` si se puede. */
export function porQueNoSePrepara(resumen: ResumenDelBono): string | null {
  if (resumen.estimado) {
    return `Las cifras son estimadas hasta hoy. Podrá preparar las planillas cuando cierre el período, el ${formatearFecha(resumen.hasta)}.`;
  }
  if (porPagar(resumen.grupos).length === 0) return 'No hay a quién pagarle este período.';
  return null;
}

export function problemaDeLaFecha(fecha: string, { hasta }: Pick<ResumenDelBono, 'hasta'>): string | null {
  if (!fecha) return 'Escriba la fecha de pago.';
  return fecha <= hasta ? `La fecha de pago va después del ${formatearFecha(hasta)}, cuando cierra el período.` : null;
}

/** Se permite pagar tarde, diciéndolo. */
export const avisoDeAtraso = (fecha: string, { periodo }: Pick<ResumenDelBono, 'periodo'>): string | null =>
  fecha > plazoDelPeriodo(periodo)
    ? `La ley manda pagar a más tardar el ${formatearFecha(plazoDelPeriodo(periodo))}. Puede pagar después, con su fecha real.`
    : null;
