import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { TipoDeCostoAnterior } from './costos-antes-del-inicio.js';

/** Por qué ya salió costo de un ciclo: con cualquiera de estas, su saldo inicial no se cambia. */
export type CausaDeCostoSalido = 'cosecha' | 'perdida' | 'cierre' | 'inicio_de_produccion' | 'division';

interface ClaseDeOrigen {
  /** La causa, si las filas de ese origen sacan costo del ciclo cuando no suman cero. */
  saca: CausaDeCostoSalido | null;
  /** Con qué tipo cuenta como costo anterior al inicio de la empresa; `null` si no cuenta. */
  tipo: readonly TipoDeCostoAnterior[];
}

const cargo = (...tipo: TipoDeCostoAnterior[]): ClaseDeOrigen => ({ saca: null, tipo });
const salida = (saca: CausaDeCostoSalido, tipo: TipoDeCostoAnterior): ClaseDeOrigen => ({ saca, tipo: [tipo] });

/**
 * Cada origen del auxiliar de costos, clasificado (`diseno-cultivos.md`, «CU-9d: diseño de datos», punto 4). Una prueba
 * falla si aparece un origen sin clasificar. El saldo inicial no cuenta: su corte se cuida aparte. Un traslado entre
 * ciclos saca costo mientras la división siga vigente, así que eso lo decide la división y no sus filas.
 */
export const CLASES_DE_ORIGEN: Readonly<Record<string, ClaseDeOrigen>> = {
  saldo_inicial: cargo(),
  jornales: cargo('labor'),
  planilla: cargo('labor'),
  insumos: cargo('aplicacion'),
  recalculo_de_insumos: cargo('aplicacion'),
  asignacion: cargo('compra', 'pago'),
  renta_en_especie: cargo('renta'),
  depreciacion: cargo('depreciacion'),
  reparto: cargo('reparto'),
  ajuste_de_renta: cargo('cierre'),
  cosecha: salida('cosecha', 'cosecha'),
  perdida: salida('perdida', 'perdida'),
  liquidacion: salida('cierre', 'cierre'),
  deterioro_del_ciclo: salida('cierre', 'cierre'),
  traslado_a_activo: salida('inicio_de_produccion', 'inicio_de_produccion'),
  traslado_entre_ciclos: cargo('division'),
};

const ORDEN: readonly CausaDeCostoSalido[] = ['cosecha', 'perdida', 'cierre', 'inicio_de_produccion', 'division'];

/** Las causas por las que ya salió costo: orígenes de salida que no suman cero y una división vigente. */
export function causasDeCostoSalido(entrada: {
  filas: ReadonlyArray<{ origen: string; montoCentavos: number }>;
  enDivisionVigente: boolean;
}): CausaDeCostoSalido[] {
  const netos = new Map<string, number>();
  for (const { origen, montoCentavos } of entrada.filas) netos.set(origen, (netos.get(origen) ?? 0) + montoCentavos);
  const causas = new Set<CausaDeCostoSalido>(entrada.enDivisionVigente ? ['division'] : []);
  for (const [origen, neto] of netos) {
    const causa = CLASES_DE_ORIGEN[origen]?.saca;
    if (causa && neto !== 0) causas.add(causa);
  }
  return ORDEN.filter((causa) => causas.has(causa));
}

const NOMBRES: Readonly<Record<CausaDeCostoSalido, string>> = {
  cosecha: 'cosecha',
  perdida: 'pérdida',
  cierre: 'cierre',
  inicio_de_produccion: 'inicio de producción',
  division: 'división',
};

function texto(causas: readonly CausaDeCostoSalido[], nacidoDeDivision: boolean): string {
  if (nacidoDeDivision && causas.includes('division'))
    return 'Este ciclo nació de una división y su costo de antes viene del ciclo de origen. Para cambiarlo, anule la división, corrija el saldo del ciclo de origen y vuelva a dividir.';
  const salidas = causas.filter((causa) => causa !== 'division').map((causa) => NOMBRES[causa]);
  if (salidas.length === 0)
    return 'Este ciclo ya se dividió y parte de su costo pasó al otro. Anule primero la división, cambie el saldo inicial y vuelva a dividir. Si ya no se puede anular, pida a su contador el ajuste en Contabilidad.';
  return `Ya salió costo de este ciclo (${salidas.join(', ')}). Anule primero esos registros y después cambie el saldo inicial. Si ya no se pueden anular, pida a su contador el ajuste en Contabilidad.`;
}

/** Ya salió costo del ciclo: cambiar su saldo inicial cambiaría lo que ya se llevó otro registro. */
export class SaldoInicialConCostoSalido extends ReglaDeNegocioInfringida {
  readonly codigo = 'saldo_inicial_con_costo_salido';

  constructor(causas: readonly CausaDeCostoSalido[], nacidoDeDivision: boolean) {
    super(texto(causas, nacidoDeDivision), { causas });
  }
}
