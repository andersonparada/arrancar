import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { diaAnterior } from './saldo-inicial-del-ciclo.js';
import { enDiaMesAnio } from './subproducto-tras-cierre.js';

/** Los tipos de registro con costo que no pueden quedar antes del inicio de la empresa, en el orden en que se nombran. */
export const TIPOS_DE_COSTO_ANTERIOR = [
  'labor',
  'aplicacion',
  'compra',
  'pago',
  'renta',
  'depreciacion',
  'reparto',
  'cosecha',
  'perdida',
  'division',
  'cierre',
  'inicio_de_produccion',
] as const;

export type TipoDeCostoAnterior = (typeof TIPOS_DE_COSTO_ANTERIOR)[number];

/** Cuántos registros vigentes de un tipo hay antes de una fecha, y la fecha real del primero. */
export interface CostoAnterior {
  tipo: TipoDeCostoAnterior;
  cantidad: number;
  primera: string;
}

const NOMBRES: Readonly<Record<TipoDeCostoAnterior, readonly [string, string]>> = {
  labor: ['labor', 'labores'],
  aplicacion: ['aplicación de insumos', 'aplicaciones de insumos'],
  compra: ['compra asignada', 'compras asignadas'],
  pago: ['pago asignado', 'pagos asignados'],
  renta: ['renta en especie', 'rentas en especie'],
  depreciacion: ['cargo por depreciación', 'cargos por depreciación'],
  reparto: ['reparto de la bolsa común', 'repartos de la bolsa común'],
  cosecha: ['cosecha', 'cosechas'],
  perdida: ['pérdida', 'pérdidas'],
  division: ['división de ciclo', 'divisiones de ciclo'],
  cierre: ['cierre de ciclo', 'cierres de ciclo'],
  inicio_de_produccion: ['inicio de producción', 'inicios de producción'],
};

const ordenados = (costos: readonly CostoAnterior[]): CostoAnterior[] =>
  [...costos].sort((a, b) => TIPOS_DE_COSTO_ANTERIOR.indexOf(a.tipo) - TIPOS_DE_COSTO_ANTERIOR.indexOf(b.tipo));

function lista(costos: readonly CostoAnterior[]): string {
  const partes = ordenados(costos).map(({ tipo, cantidad }) => `${cantidad} ${NOMBRES[tipo][cantidad === 1 ? 0 : 1]}`);
  if (partes.length < 2) return partes.join('');
  return `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
}

/** La fecha del primer registro anterior. */
export const primeraFecha = (costos: readonly CostoAnterior[]): string =>
  costos.map(({ primera }) => primera).sort()[0] ?? '';

const hay = (costos: readonly CostoAnterior[], ...tipos: TipoDeCostoAnterior[]): boolean =>
  costos.some(({ tipo }) => tipos.includes(tipo));

/** Las frases que se agregan según lo que haya, en su orden. */
function frases(costos: readonly CostoAnterior[], fechaDeInicio: string): string[] {
  const compras = `No sume las compras: asígnelas otra vez y entrarán con fecha del ${enDiaMesAnio(fechaDeInicio)}.`;
  return [
    ...(hay(costos, 'compra') ? [compras] : []),
    ...(hay(costos, 'cosecha', 'perdida') ? ['Reste lo que ya había salido en cosechas y pérdidas.'] : []),
    ...(hay(costos, 'aplicacion', 'cosecha') ? ['Revise también el saldo inicial de la bodega.'] : []),
  ];
}

const comienzo = (costos: readonly CostoAnterior[]): string =>
  `${lista(costos)}. El primero es del ${enDiaMesAnio(primeraFecha(costos))}.`;

const reabrir = (costos: readonly CostoAnterior[]): string =>
  hay(costos, 'cierre') ? 'reabra los ciclos cerrados, ' : '';

/**
 * El rechazo del cambio de la fecha de inicio. Si la contabilidad ya empezó antes de la fecha nueva, lo dice antes de
 * pedir que se anule nada.
 */
export function textoDeRechazoDeFecha(entrada: {
  costos: readonly CostoAnterior[];
  fechaDeInicio: string;
  inicioContable: string | null;
}): string {
  const { costos, fechaDeInicio, inicioContable } = entrada;
  const nueva = enDiaMesAnio(fechaDeInicio);
  const contador =
    inicioContable !== null && inicioContable < fechaDeInicio
      ? [`La contabilidad ya empezó el ${enDiaMesAnio(inicioContable)}: antes de anular algo, hable con su contador.`]
      : [];
  return [
    `Cultivos ya tiene registros de antes del ${nueva}: ${comienzo(costos)}`,
    'Elija esa fecha o una anterior.',
    ...contador,
    `Si de verdad empieza el ${nueva}, ${reabrir(costos)}anule esos registros, cambie la fecha y corrija el saldo inicial de cada ciclo a lo que llevaba en proceso al ${enDiaMesAnio(diaAnterior(fechaDeInicio))}.`,
    ...frases(costos, fechaDeInicio),
  ].join(' ');
}

/** El hallazgo de la revisión del cierre cuando quedan costos anteriores al inicio. */
export function textoDeCostosAnterioresEnElCierre(entrada: {
  costos: readonly CostoAnterior[];
  fechaDeInicio: string;
}): string {
  const { costos, fechaDeInicio } = entrada;
  const corte = enDiaMesAnio(diaAnterior(fechaDeInicio));
  const anular = hay(costos, 'cierre') ? 'reabra los ciclos cerrados, anule esos registros' : 'anúlelos';
  return [
    `Hay registros de Cultivos de antes del ${enDiaMesAnio(fechaDeInicio)}: ${comienzo(costos)}`,
    `Antes de cerrar la carga, ${anular} y corrija el saldo inicial de sus ciclos a lo que llevaban en proceso al ${corte}, o corrija la fecha de inicio.`,
    ...frases(costos, fechaDeInicio),
  ].join(' ');
}

/** El cambio de la fecha de inicio dejaría antes de ella registros vigentes de Cultivos con costo. */
export class FechaDeInicioConCostosDeCultivos extends ReglaDeNegocioInfringida {
  readonly codigo = 'fecha_de_inicio_con_costos_de_cultivos';

  constructor(entrada: { costos: readonly CostoAnterior[]; fechaDeInicio: string; inicioContable: string | null }) {
    const { costos } = entrada;
    const porTipo = Object.fromEntries(ordenados(costos).map(({ tipo, cantidad }) => [tipo, cantidad]));
    const cantidad = costos.reduce((suma, costo) => suma + costo.cantidad, 0);
    super(textoDeRechazoDeFecha(entrada), { cantidad, primera: primeraFecha(costos), porTipo });
  }
}
