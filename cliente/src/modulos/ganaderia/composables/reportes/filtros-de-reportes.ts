import type { Consulta } from '@/modulos/core/servicios/cliente-http';
import { hoyEnIso } from '../animales/edicion-de-animal';
import type { CampoDeFiltro, DefinicionDeReporte, FiltrosDeReporte } from './definiciones-de-reportes';

const dos = (numero: number): string => String(numero).padStart(2, '0');
const fechaIso = (anio: number, mes: number, dia: number): string => `${anio}-${dos(mes)}-${dos(dia)}`;

/** Un período para elegir de un toque. */
export interface PeriodoRapido {
  texto: string;
  desde: string;
  hasta: string;
}

/** Este mes, el mes anterior, este año (hasta hoy) y el año anterior: lo que más se pide en una finca. */
export function periodosRapidos(hoy: Date = new Date()): PeriodoRapido[] {
  const anio = hoy.getFullYear();
  const mes = hoy.getMonth() + 1;
  const anterior = new Date(anio, mes - 2, 1);
  const finDelAnterior = new Date(anio, mes - 1, 0);
  return [
    { texto: 'Este mes', desde: fechaIso(anio, mes, 1), hasta: hoyEnIso(hoy) },
    {
      texto: 'Mes anterior',
      desde: fechaIso(anterior.getFullYear(), anterior.getMonth() + 1, 1),
      hasta: fechaIso(finDelAnterior.getFullYear(), finDelAnterior.getMonth() + 1, finDelAnterior.getDate()),
    },
    { texto: 'Este año', desde: fechaIso(anio, 1, 1), hasta: hoyEnIso(hoy) },
    { texto: 'Año anterior', desde: fechaIso(anio - 1, 1, 1), hasta: fechaIso(anio - 1, 12, 31) },
  ];
}

/** Los filtros con que abre cada reporte: el año en curso hasta hoy, o solo hoy para los de una fecha. */
export function filtrosIniciales(hoy: Date = new Date()): FiltrosDeReporte {
  return {
    desde: fechaIso(hoy.getFullYear(), 1, 1),
    hasta: hoyEnIso(hoy),
    fecha: hoyEnIso(hoy),
    localidadId: null,
    especie: null,
    propietario: '',
    loteId: null,
    categoria: null,
    terceroId: null,
    sinGuia: null,
    tipo: null,
    conteoId: null,
    compradorId: null,
    periodo: 'mes',
  };
}

type Errores = Partial<Record<CampoDeFiltro, string>>;

const DIAS_MAXIMOS_DEL_PERIODO = 366;
const MILISEGUNDOS_POR_DIA = 86_400_000;

const diasEntre = (desde: string, hasta: string): number =>
  Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / MILISEGUNDOS_POR_DIA);

type Regla = (filtros: FiltrosDeReporte) => string | undefined;

/** Lo que el servidor exige de cada filtro; el alcance (qué fincas ve el usuario) lo decide el servidor. */
const REGLAS: Partial<Record<CampoDeFiltro, Regla>> = {
  desde: (f) => {
    if (!f.desde) return 'Escriba la fecha inicial.';
    if (f.hasta && f.desde > f.hasta) return 'La fecha inicial no puede ser posterior a la final.';
    return f.hasta && diasEntre(f.desde, f.hasta) >= DIAS_MAXIMOS_DEL_PERIODO
      ? 'El período no puede pasar de un año: pida el reporte por partes.'
      : undefined;
  },
  hasta: (f) => (f.hasta ? undefined : 'Escriba la fecha final.'),
  fecha: (f) => (f.fecha ? undefined : 'Escriba la fecha.'),
  conteoId: (f) => (f.conteoId ? undefined : 'Elija el conteo que quiere ver.'),
};

/** Lo que hay que corregir antes de pedir el reporte, por filtro. */
export function erroresDeFiltros(definicion: DefinicionDeReporte, filtros: FiltrosDeReporte): Errores {
  const errores: Errores = {};
  for (const campo of definicion.campos) {
    const mensaje = REGLAS[campo]?.(filtros);
    if (mensaje) errores[campo] = mensaje;
  }
  return errores;
}

/** Los filtros del reporte tal como los pide la API: solo los suyos y sin los vacíos. */
export function consultaDe(definicion: DefinicionDeReporte, filtros: FiltrosDeReporte): Consulta {
  const consulta: Consulta = {};
  for (const campo of definicion.campos) {
    const valor = filtros[campo];
    if (valor !== null && valor.trim() !== '') consulta[campo] = valor.trim();
  }
  return consulta;
}
