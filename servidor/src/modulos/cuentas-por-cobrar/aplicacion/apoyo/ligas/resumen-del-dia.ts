import type { CajaDelDia, LoDelDia } from '../../../../core/contratos/cuentas-por-cobrar-factura-del-dia.contratos.js';
import type { FilaDelDia } from '../../puertos/puertos-de-ligas.js';

interface Pedido {
  dia: string;
  /** El total de la factura; nulo al pedir la lista. */
  totalCentavos: number | null;
  localidadId: string | null;
  conLista: boolean;
  limiteCentavos: number;
}

const suma = (filas: readonly FilaDelDia[]): number => filas.reduce((total, fila) => total + fila.totalCentavos, 0);

/** Si la factura dice su establecimiento y hay ventas de él, solo cuentan esas y las de cajas sin establecimiento. */
function delEstablecimiento(filas: readonly FilaDelDia[], localidadId: string | null): readonly FilaDelDia[] {
  if (!localidadId || !filas.some((fila) => fila.localidadId === localidadId)) return filas;
  return filas.filter((fila) => fila.localidadId === localidadId || fila.localidadId === null);
}

function porCaja(marcadas: readonly FilaDelDia[]): CajaDelDia[] {
  const cajas = new Map<string, CajaDelDia>();
  for (const { cajaId, caja, localidadId, totalCentavos } of marcadas) {
    if (!cajaId) continue;
    const vacia = { cajaId, nombre: caja!, localidadId, cuantas: 0, totalCentavos: 0 };
    const antes = cajas.get(cajaId) ?? vacia;
    cajas.set(cajaId, { ...antes, cuantas: antes.cuantas + 1, totalCentavos: antes.totalCentavos + totalCentavos });
  }
  return [...cajas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
}

const enLista = (filas: readonly FilaDelDia[]): NonNullable<LoDelDia['ventas']> =>
  filas
    .filter(({ visible }) => visible)
    .map(({ ventaId, numero, cajaId, caja, localidadId, totalCentavos, marcada }) => ({
      ...{ ventaId: ventaId!, numero: numero!, cajaId: cajaId!, caja: caja!, localidadId },
      ...{ totalCentavos, marcada },
    }));

/**
 * Lo del día para la factura del día. El monto solo se dice a quien ve todas esas ventas, o si la factura es justo por
 * esa suma; de las cajas que no se ven, solo cuántas son.
 */
export function resumenDelDia(filas: readonly FilaDelDia[], pedido: Pedido): LoDelDia {
  const propias = delEstablecimiento(filas, pedido.localidadId);
  const entran = propias.filter(({ entra }) => entra);
  const marcadas = entran.filter(({ marcada }) => marcada);
  const deOtraCaja = marcadas.filter(({ visible }) => !visible).length;
  const total = suma(marcadas);
  return {
    dia: pedido.dia,
    cuantas: marcadas.length,
    totalCentavos: deOtraCaja === 0 || total === pedido.totalCentavos ? total : null,
    sinMarcar: entran.length - marcadas.length,
    noEntran: propias.length - entran.length,
    limiteCentavos: pedido.limiteCentavos,
    deOtraCaja,
    cajas: porCaja(marcadas),
    ...(pedido.conLista && { ventas: enLista(entran) }),
  };
}
