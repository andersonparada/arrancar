import type { LibroDeDepreciacion } from '../depreciacion/tramo.js';

/** Una cuota vigente de un activo en un libro y un mes, con lo que el reporte necesita para agruparla. */
export interface CuotaParaReporte {
  activoId: string;
  codigo: string;
  descripcion: string;
  claseNombre: string;
  periodo: string;
  libro: LibroDeDepreciacion;
  montoCentavos: number;
  ocioso: boolean;
  localidadNombre: string | null;
  departamentoNombre: string | null;
}

/** Las cuotas de un activo en un mes, con los dos libros lado a lado. */
export interface CuotasDeActivoEnUnMes {
  activoId: string;
  codigo: string;
  descripcion: string;
  claseNombre: string;
  periodo: string;
  contableCentavos: number;
  fiscalCentavos: number;
  ocioso: boolean;
}

/** Lo depreciado de una clase, localidad o departamento. */
export interface TotalDeCuotas {
  nombre: string;
  contableCentavos: number;
  fiscalCentavos: number;
}

export interface TotalesDeCuotas {
  porClase: TotalDeCuotas[];
  porLocalidad: TotalDeCuotas[];
  porDepartamento: TotalDeCuotas[];
  contableCentavos: number;
  fiscalCentavos: number;
  /** La parte de la cuota fiscal que corresponde a bienes ociosos (riesgo de no deducibilidad, V-4). */
  fiscalDeOciososCentavos: number;
}

/** Junta las cuotas de cada activo y mes en una fila con los dos libros; ordenadas por código y mes. */
export function cuotasPorActivoYMes(cuotas: readonly CuotaParaReporte[]): CuotasDeActivoEnUnMes[] {
  const filas = new Map<string, CuotasDeActivoEnUnMes>();
  for (const { libro, montoCentavos, ...cuota } of cuotas) {
    const llave = `${cuota.activoId}#${cuota.periodo}`;
    const fila = filas.get(llave) ?? {
      ...{ activoId: cuota.activoId, codigo: cuota.codigo, descripcion: cuota.descripcion },
      ...{ claseNombre: cuota.claseNombre, periodo: cuota.periodo, ocioso: cuota.ocioso },
      ...{ contableCentavos: 0, fiscalCentavos: 0 },
    };
    fila[libro === 'contable' ? 'contableCentavos' : 'fiscalCentavos'] += montoCentavos;
    filas.set(llave, fila);
  }
  return [...filas.values()].sort((a, b) => a.codigo.localeCompare(b.codigo) || a.periodo.localeCompare(b.periodo));
}

function totalPor(cuotas: readonly CuotaParaReporte[], nombreDe: (cuota: CuotaParaReporte) => string) {
  const totales = new Map<string, TotalDeCuotas>();
  for (const cuota of cuotas) {
    const nombre = nombreDe(cuota);
    const total = totales.get(nombre) ?? { nombre, contableCentavos: 0, fiscalCentavos: 0 };
    total[cuota.libro === 'contable' ? 'contableCentavos' : 'fiscalCentavos'] += cuota.montoCentavos;
    totales.set(nombre, total);
  }
  return [...totales.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

const sumaDe = (cuotas: readonly CuotaParaReporte[], libro: LibroDeDepreciacion, soloOciosos = false): number =>
  cuotas
    .filter((cuota) => cuota.libro === libro && (!soloOciosos || cuota.ocioso))
    .reduce((suma, cuota) => suma + cuota.montoCentavos, 0);

/** Los totales de las cuotas por clase, localidad y departamento (centro de costo) y en conjunto. */
export function totalesDeCuotas(cuotas: readonly CuotaParaReporte[]): TotalesDeCuotas {
  return {
    porClase: totalPor(cuotas, (cuota) => cuota.claseNombre),
    porLocalidad: totalPor(cuotas, (cuota) => cuota.localidadNombre ?? 'Sin localidad'),
    porDepartamento: totalPor(cuotas, (cuota) => cuota.departamentoNombre ?? 'Sin departamento'),
    contableCentavos: sumaDe(cuotas, 'contable'),
    fiscalCentavos: sumaDe(cuotas, 'fiscal'),
    fiscalDeOciososCentavos: sumaDe(cuotas, 'fiscal', true),
  };
}
