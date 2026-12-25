import type { LiberacionEnElEvento } from '../../../../core/contratos/planilla.contratos.js';
import type { LineaParaElEvento } from '../../../dominio/eventos-de-planilla.js';
import {
  llaveDeSaldo,
  type CargoDeLinea,
  type PagoContraProvision,
} from '../../../dominio/provisiones/cargo-a-provisiones.js';
import type { MovimientoDeProvision, TipoDeProvision } from '../../../dominio/provisiones/movimiento-de-provision.js';
import { provisionadoDelFiniquito } from '../../../dominio/provisiones/provisionado-del-finiquito.js';
import { cierreDelPeriodoCerrado } from '../../../dominio/provisiones/periodos-de-prestacion.js';
import { tipoQueCancela, tipoQueDevenga } from '../../../dominio/provisiones/tipo-de-provision.js';
import type { PoliticaContable, SaldoDeProvision } from '../../puertos/puertos-de-provisiones.js';

/** Un movimiento por guardar y si Contabilidad lo registra. */
export type MovimientoDeLaPlanilla = MovimientoDeProvision & {
  contable: boolean;
  /** Solo si no es la de devengo de la planilla (la parte del período cerrado de una planilla que cruza el cierre). */
  fecha?: string;
};

/** Las líneas que pagan una provisión, en un orden fijo (relación, tipo, concepto) para que el reparto sea repetible. */
export function pagosContraProvision(filas: readonly LineaParaElEvento[]): PagoContraProvision[] {
  const pagos: PagoContraProvision[] = [];
  filas.forEach((fila, indice) => {
    const tipo = tipoQueCancela(fila.naturaleza);
    if (tipo !== null && fila.monto > 0)
      pagos.push({ indice, relacionId: fila.relacionId, tipo, montoCentavos: fila.monto });
  });
  return pagos.sort(
    (a, b) => a.relacionId.localeCompare(b.relacionId) || a.tipo.localeCompare(b.tipo) || a.indice - b.indice,
  );
}

/** El cierre de los períodos de aguinaldo y Bono 14 ya cerrados a la fecha de devengo: lo posterior no lo toca el pago. */
export const cortesDelPeriodoCerrado = (fecha: string) => ({
  aguinaldo: cierreDelPeriodoCerrado('aguinaldo', fecha),
  bono14: cierreDelPeriodoCerrado('bono_14', fecha),
});

export const saldosPorLlave = (saldos: readonly SaldoDeProvision[]): Map<string, number> =>
  new Map(saldos.map((saldo) => [llaveDeSaldo(saldo.relacionId, saldo.tipo), saldo.saldoCentavos]));

const conCentavos =
  <T extends { relacionId: string; tipo: TipoDeProvision }>(campo: keyof T) =>
  (fila: T) => ({ relacionId: fila.relacionId, tipo: fila.tipo, centavos: Number(fila[campo]) });

/** Suma montos por relación y tipo, solo de las relaciones que terminan. */
function sumarPorLlave(
  filas: readonly { relacionId: string; tipo: TipoDeProvision; centavos: number }[],
  liquidadas: ReadonlySet<string>,
): Map<string, number> {
  const suma = new Map<string, number>();
  for (const { relacionId, tipo, centavos } of filas) {
    const llave = llaveDeSaldo(relacionId, tipo);
    if (liquidadas.has(relacionId)) suma.set(llave, (suma.get(llave) ?? 0) + centavos);
  }
  return suma;
}

/**
 * El saldo de cada provisión de las relaciones que terminan: el de toda la cadena y el devengo de la misma planilla de
 * finiquito (`provisionadoDelFiniquito`). Con él se carga lo pagado y se libera lo que sobra, de modo que el auxiliar del
 * trabajador queda en cero.
 */
export function saldosDelFiniquito(
  completos: readonly SaldoDeProvision[],
  datos: {
    devengado: readonly MovimientoDeLaPlanilla[];
    relacionesLiquidadas: readonly { relacionId: string }[];
  },
): Map<string, number> {
  const liquidadas = new Set(datos.relacionesLiquidadas.map(({ relacionId }) => relacionId));
  const delaCadena = sumarPorLlave(completos.map(conCentavos('saldoCentavos')), liquidadas);
  const propios = sumarPorLlave(datos.devengado.map(conCentavos('montoCentavos')), liquidadas);
  const llaves = new Set([...delaCadena.keys(), ...propios.keys()]);
  return new Map(
    [...llaves].map((llave) => [
      llave,
      provisionadoDelFiniquito({
        saldoDeLaCadenaCentavos: delaCadena.get(llave) ?? 0,
        devengoPropioCentavos: propios.get(llave) ?? 0,
      }),
    ]),
  );
}

/** Contra qué saldo se carga cada pago: el del período cerrado y, en las relaciones que terminan, el del finiquito. */
export function saldosParaElCargo(
  delPeriodo: ReadonlyMap<string, { relacionId: string; saldoCentavos: number }>,
  datos: { delFiniquito: ReadonlyMap<string, number>; relacionesLiquidadas: readonly { relacionId: string }[] },
): Map<string, number> {
  const liquidadas = new Set(datos.relacionesLiquidadas.map(({ relacionId }) => relacionId));
  const saldos = new Map<string, number>();
  for (const [llave, { relacionId, saldoCentavos }] of delPeriodo) {
    if (!liquidadas.has(relacionId)) saldos.set(llave, saldoCentavos);
  }
  return new Map([...saldos, ...datos.delFiniquito]);
}

export const filasPorLlave = (saldos: readonly SaldoDeProvision[]): Map<string, SaldoDeProvision> =>
  new Map(saldos.map((saldo) => [llaveDeSaldo(saldo.relacionId, saldo.tipo), saldo]));

function sumar(movimientos: Map<string, MovimientoDeLaPlanilla>, movimiento: MovimientoDeLaPlanilla): void {
  const llave = `${movimiento.clase}|${llaveDeSaldo(movimiento.relacionId, movimiento.tipo)}`;
  const actual = movimientos.get(llave);
  movimientos.set(llave, { ...movimiento, montoCentavos: (actual?.montoCentavos ?? 0) + movimiento.montoCentavos });
}

/** El devengo de las provisiones del mes (C2: se registra aparte de lo que se cargó); Planilla lo guarda siempre. */
export function devengos(filas: readonly LineaParaElEvento[], contable: boolean): MovimientoDeLaPlanilla[] {
  const suma = new Map<string, MovimientoDeLaPlanilla>();
  for (const fila of filas) {
    const tipo = fila.tipo === 'provision' ? tipoQueDevenga(fila.naturaleza) : null;
    if (tipo !== null && fila.monto > 0) {
      sumar(suma, { relacionId: fila.relacionId, tipo, clase: 'devengo', montoCentavos: fila.monto, contable });
    }
  }
  return [...suma.values()];
}

export function cargadoPorLlave(pagos: readonly PagoContraProvision[], cargos: ReadonlyMap<number, CargoDeLinea>) {
  const cargado = new Map<string, number>();
  for (const { indice, relacionId, tipo } of pagos) {
    const llave = llaveDeSaldo(relacionId, tipo);
    cargado.set(llave, (cargado.get(llave) ?? 0) + (cargos.get(indice)?.contraProvisionCentavos ?? 0));
  }
  return cargado;
}

export function movimientosDeCargo(
  pagos: readonly PagoContraProvision[],
  datos: { cargos: ReadonlyMap<number, CargoDeLinea>; contable: boolean },
): MovimientoDeLaPlanilla[] {
  const suma = new Map<string, MovimientoDeLaPlanilla>();
  for (const { indice, relacionId, tipo } of pagos) {
    const montoCentavos = datos.cargos.get(indice)?.contraProvisionCentavos ?? 0;
    if (montoCentavos > 0) sumar(suma, { relacionId, tipo, clase: 'cargo', montoCentavos, contable: datos.contable });
  }
  return [...suma.values()];
}

export function movimientosDeLiberacion(
  liberaciones: readonly { relacionId: string; liberacion: LiberacionEnElEvento }[],
  contable: boolean,
): MovimientoDeLaPlanilla[] {
  return liberaciones.map(({ relacionId, liberacion }) => ({
    relacionId,
    tipo: liberacion.tipo,
    clase: 'liberacion' as const,
    montoCentavos: liberacion.montoCentavos,
    contable,
  }));
}

/** Con el registro apagado nada se carga contra la provisión: todo lo pagado va al gasto. */
export function cargosParaContabilidad(
  cargos: ReadonlyMap<number, CargoDeLinea>,
  filas: readonly LineaParaElEvento[],
  politica: Pick<PoliticaContable, 'registrarProvisiones'>,
): ReadonlyMap<number, CargoDeLinea> {
  if (politica.registrarProvisiones) return cargos;
  return new Map(
    [...cargos.keys()].map((indice) => [
      indice,
      { contraProvisionCentavos: 0, excesoCentavos: filas[indice]?.monto ?? 0 },
    ]),
  );
}

export function aLiberacion(datos: {
  sobrante: { tipo: TipoDeProvision; montoCentavos: number };
  conceptoId: string;
  fila: LineaParaElEvento;
  politica: PoliticaContable;
}): LiberacionEnElEvento {
  const { sobrante, conceptoId, fila, politica } = datos;
  const { destino, localidadId, moduloDeRubro = null } = fila;
  const terceroId = politica.detalleDeProvisiones === 'por_trabajador' ? fila.terceroId : null;
  const { tipo, montoCentavos } = sobrante;
  const { cotizaIgss } = fila;
  const tarjetaId = fila.tarjeta?.id ?? null;
  return { conceptoId, tipo, destino, localidadId, moduloDeRubro, terceroId, cotizaIgss, montoCentavos, tarjetaId };
}
