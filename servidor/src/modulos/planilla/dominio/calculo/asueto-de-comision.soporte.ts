import type { Periodo } from '../periodos-de-planilla.js';
import { asuetoDe, JUNIO } from './comisiones.soporte.js';
import {
  asignadoDe,
  CONDICION_DE_JORNAL,
  CONDICION_DE_SUELDO,
  entradaDeEjemplo,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { CondicionDeCalculo, EntradaDeCalculo, NovedadDeCalculo } from './entrada.js';
import type { ComisionPagada, HistoriaDeComisiones } from './periodo-ganado.js';
import type { AsuetoDePlanilla } from '../asuetos-de-planilla.js';

export const SUELDO = CONDICION_DE_SUELDO;
export const JORNAL = CONDICION_DE_JORNAL;

/** La comisión con los días en que se ganó. */
export const comisionDel = (novedad: NovedadDeCalculo, { desde, hasta }: Periodo): NovedadDeCalculo => ({
  ...novedad,
  ganadaDesde: desde,
  ganadaHasta: hasta,
});

export const pagada = (periodo: Periodo, monto: number, sinAsueto = false): ComisionPagada => ({
  periodo,
  monto,
  sinAsueto,
  diasDeclarados: null,
});

interface Caso {
  periodo: Periodo;
  periodicidad?: EntradaDeCalculo['periodicidad'];
  condicion?: CondicionDeCalculo;
  novedades: NovedadDeCalculo[];
  /** Las que ya tomó otra planilla. */
  yaTomadas?: NovedadDeCalculo[];
  asuetos?: AsuetoDePlanilla[];
  comisiones?: ComisionPagada[];
  asuetosPagados?: Map<string, number>;
  complementaria?: boolean;
  encendido?: boolean;
  /** Los períodos que una ordinaria ya aprobó. */
  aprobados?: Periodo[];
}

/** La historia de 2027: la misma condición todo el año y el asueto del 30 de junio si no se dice otro. */
function historiaDelCaso(caso: Caso, condicion: CondicionDeCalculo): HistoriaDeComisiones {
  const { tipoDePago, unidadDelSalario } = condicion;
  const todoElAnio = { desde: '2027-01-01', hasta: '2027-12-31', tipoDePago, unidadDelSalario };
  return {
    novedades: [...(caso.yaTomadas ?? []), ...caso.novedades],
    asuetos: caso.asuetos ?? [asuetoDe(JUNIO.hasta)],
    condiciones: [{ ...todoElAnio, pagada: false, fechaAncla: null }],
    comisiones: caso.comisiones ?? [],
    asuetosPagados: caso.asuetosPagados ?? new Map(),
    periodosAprobados: caso.aprobados ?? [],
  };
}

/** Una planilla de 2027 con la opción del asueto encendida, salvo que el caso la apague. */
export function entradaDelAsueto(caso: Caso, inicio = '2025-01-01'): EntradaDeCalculo {
  const { periodo, condicion = SUELDO, periodicidad = 'mensual' } = caso;
  const asignados = condicion.tipoDePago === 'comision' ? [] : [asignadoDe('sueldo_ordinario')];
  const base = entradaDeEjemplo({
    periodo,
    periodicidad,
    fechaAncla: '2027-01-04',
    complementaria: caso.complementaria ?? false,
    tramos: [tramoDe(periodo, condicion, asignados)],
    novedades: caso.novedades,
    asuetos: (caso.asuetos ?? [asuetoDe(JUNIO.hasta)]).filter(({ fecha }) => fecha >= periodo.desde),
    historiaDeComisiones: historiaDelCaso(caso, condicion),
    minimoMensual: 432_246,
    minimoDiario: 14_211,
  });
  base.trabajador.inicioDeLaRelacion = inicio;
  base.configuracion.asuetoDeComisionConSueldo = caso.encendido ?? true;
  return base;
}

export const reciboCon = reciboDe;
