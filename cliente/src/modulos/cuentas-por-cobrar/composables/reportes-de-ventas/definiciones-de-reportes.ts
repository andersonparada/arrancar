import { cumpleModulos } from '@/modulos/core/acceso/requisito-de-modulos';
import type { Consulta } from '@/modulos/core/servicios/cliente-http';
import { aFechaIso, errorDelPeriodo } from '@/modulos/core/utilidades/periodos-de-reporte';
import { DEFINICIONES_DE_REPORTES } from './catalogo-de-reportes';

export type CampoDeReporte =
  'cajaId' | 'formaId' | 'vendedorId' | 'usuarioId' | 'clase' | 'estado' | 'tipo' | 'anio' | 'accion' | 'recurso';

export type GrupoDeReporte = 'ventas' | 'caja' | 'efectivo' | 'auditoria';

/** El texto vacío es «todos»; las fechas y el año empiezan llenos. */
export type FiltrosDeReporte = Record<CampoDeReporte | 'desde' | 'hasta', string>;

export interface DefinicionDeReporte {
  /** También es la dirección en la API y en la pantalla. */
  clave: string;
  grupo: GrupoDeReporte;
  titulo: string;
  descripcion: string;
  /** Si pide desde y hasta; los demás son a hoy (o por año). */
  conPeriodo: boolean;
  /** Pide una sola fecha de corte; empieza en el último día del mes. */
  alCorte?: boolean;
  campos: CampoDeReporte[];
  /** Todos hacen falta para verlo, sin el prefijo del módulo. */
  permisos: string[];
  permisoDeExportar: string;
  /** El módulo sin el cual el reporte no tiene nada que decir. */
  requiereModulo?: string;
}

export const PREFIJO_DE_PERMISO = 'cuentas-por-cobrar.';

export { DEFINICIONES_DE_REPORTES };

export const definicionDeReporte = (clave: string): DefinicionDeReporte | undefined =>
  DEFINICIONES_DE_REPORTES.find((definicion) => definicion.clave === clave);

export const GRUPOS_DE_REPORTES: { grupo: GrupoDeReporte; titulo: string }[] = [
  { grupo: 'ventas', titulo: 'Ventas' },
  { grupo: 'caja', titulo: 'Caja' },
  { grupo: 'efectivo', titulo: 'Dinero cobrado sin caja ni banco' },
  { grupo: 'auditoria', titulo: 'Auditoría' },
];

export const puedeVer = (definicion: DefinicionDeReporte, puede: (permiso: string) => boolean): boolean =>
  definicion.permisos.every((permiso) => puede(`${PREFIJO_DE_PERMISO}${permiso}`));

/** El índice: cada grupo con los reportes que el usuario puede abrir; un grupo vacío no sale. */
export function reportesVisibles(puede: (permiso: string) => boolean, moduloActivo: (clave: string) => boolean) {
  return GRUPOS_DE_REPORTES.map(({ grupo, titulo }) => ({
    titulo,
    reportes: DEFINICIONES_DE_REPORTES.filter(
      (d) => d.grupo === grupo && puedeVer(d, puede) && cumpleModulos(d, moduloActivo),
    ),
  })).filter(({ reportes }) => reportes.length > 0);
}

/** Del primero del mes a hoy, y el año de hoy. */
export function filtrosInicialesDeReporte(hoy: Date): FiltrosDeReporte {
  const fecha = aFechaIso(hoy);
  return {
    desde: `${fecha.slice(0, 8)}01`,
    hasta: fecha,
    anio: fecha.slice(0, 4),
    cajaId: '',
    formaId: '',
    vendedorId: '',
    usuarioId: '',
    clase: '',
    estado: '',
    tipo: '',
    accion: '',
    recurso: '',
  };
}

/** Una fecha que existe: «2027-02-31», escrita a mano en la dirección, no lo es. */
function esFecha(texto: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return false;
  const [, anio, mes, dia] = partes.map(Number);
  return aFechaIso(new Date(anio!, mes! - 1, dia)) === texto;
}

/**
 * Con lo que abre un reporte. Los de corte empiezan en la fecha pedida (la trae el enlace del cierre de mes) o, si no,
 * en el último día del mes en curso.
 */
export function filtrosDeEntrada(
  definicion: DefinicionDeReporte | undefined,
  hoy: Date,
  fechaPedida = '',
): FiltrosDeReporte {
  const filtros = filtrosInicialesDeReporte(hoy);
  if (!definicion?.alCorte) return filtros;
  const finDeMes = aFechaIso(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0));
  return { ...filtros, hasta: esFecha(fechaPedida) ? fechaPedida : finDeMes };
}

/** Lo que se manda al servidor: solo lo que usa el reporte y no quedó en «todos». */
export function consultaDeReporte(definicion: DefinicionDeReporte, filtros: FiltrosDeReporte): Consulta {
  const { campos, conPeriodo, alCorte } = definicion;
  const fechas = conPeriodo ? (['desde', 'hasta'] as const) : alCorte ? (['hasta'] as const) : [];
  const usados = [...fechas, ...campos];
  return Object.fromEntries(usados.flatMap((campo) => (filtros[campo] ? [[campo, filtros[campo]]] : [])));
}

export type ErroresDeReporte = Partial<Record<'periodo' | 'anio', string>>;

const anioValido = (anio: string): boolean => /^\d{4}$/.test(anio) && Number(anio) >= 2000 && Number(anio) <= 2100;

/** Lo que se puede revisar sin preguntar al servidor; cada mensaje dice cómo corregir. */
export function erroresDeReporte(definicion: DefinicionDeReporte, filtros: FiltrosDeReporte): ErroresDeReporte {
  const errores: ErroresDeReporte = {};
  const periodo = definicion.conPeriodo ? errorDelPeriodo(filtros) : null;
  if (periodo) errores.periodo = periodo;
  if (definicion.alCorte && !filtros.hasta) errores.periodo = 'Escriba la fecha en «Ver cómo estaba al».';
  if (definicion.campos.includes('anio') && !anioValido(filtros.anio))
    errores.anio = 'Escriba el año con cuatro cifras, por ejemplo 2026.';
  return errores;
}
