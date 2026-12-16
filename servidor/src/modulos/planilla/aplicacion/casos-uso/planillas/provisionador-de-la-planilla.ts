import type {
  LiberacionEnElEvento,
  RelacionLiquidadaEnElEvento,
} from '../../../../core/contratos/planilla.contratos.js';
import type { LineaParaElEvento } from '../../../dominio/eventos-de-planilla.js';
import {
  repartirCargos,
  llaveDeSaldo,
  type CargoDeLinea,
  type PagoContraProvision,
} from '../../../dominio/provisiones/cargo-a-provisiones.js';
import { liberarAlTerminar } from '../../../dominio/provisiones/liberacion.js';
import type { MovimientoDeProvision, TipoDeProvision } from '../../../dominio/provisiones/movimiento-de-provision.js';
import { tipoQueCancela, tipoQueDevenga } from '../../../dominio/provisiones/tipo-de-provision.js';
import type { PoliticaContable, RepositorioDeProvisiones } from '../../puertos/puertos-de-provisiones.js';

/** Lo que la planilla hace con las provisiones: lo cargado por línea, lo que se guarda y lo que se libera. */
export interface PlanDeProvisiones {
  cargos: Map<number, CargoDeLinea>;
  movimientos: MovimientoDeProvision[];
  liberaciones: LiberacionEnElEvento[];
}

interface DatosDeLaPlanilla {
  fechaDeDevengo: string;
  filas: readonly LineaParaElEvento[];
  politica: PoliticaContable;
  relacionesLiquidadas: readonly RelacionLiquidadaEnElEvento[];
}

/** Las líneas que pagan una provisión, en un orden fijo (relación, tipo, concepto) para que el reparto sea repetible. */
function pagosContraProvision(filas: readonly LineaParaElEvento[]): PagoContraProvision[] {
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

function sumar(movimientos: Map<string, MovimientoDeProvision>, movimiento: MovimientoDeProvision): void {
  const llave = `${movimiento.clase}|${llaveDeSaldo(movimiento.relacionId, movimiento.tipo)}`;
  const actual = movimientos.get(llave);
  movimientos.set(llave, { ...movimiento, montoCentavos: (actual?.montoCentavos ?? 0) + movimiento.montoCentavos });
}

/** El devengo de las provisiones del mes (C2: se registra aparte de lo que se cargó), solo si la empresa las registra. */
function devengos(filas: readonly LineaParaElEvento[], politica: PoliticaContable): MovimientoDeProvision[] {
  if (!politica.registrarProvisiones) return [];
  const suma = new Map<string, MovimientoDeProvision>();
  for (const fila of filas) {
    const tipo = fila.tipo === 'provision' ? tipoQueDevenga(fila.naturaleza) : null;
    if (tipo !== null && fila.monto > 0) {
      sumar(suma, { relacionId: fila.relacionId, tipo, clase: 'devengo', montoCentavos: fila.monto });
    }
  }
  return [...suma.values()];
}

/** El cargo a la provisión (C2) y la liberación de lo que sobra (P-33), calculados por Planilla al aprobar (PL-CT). */
export class ProvisionadorDeLaPlanilla {
  constructor(private readonly provisiones: RepositorioDeProvisiones) {}

  /** Calcula con el saldo de antes de la planilla (A8, sin su propio devengo) y bloquea las relaciones. */
  async paraAprobar(datos: DatosDeLaPlanilla): Promise<PlanDeProvisiones> {
    const { filas, politica, fechaDeDevengo, relacionesLiquidadas } = datos;
    const pagos = pagosContraProvision(filas);
    const relacionIds = [
      ...new Set([
        ...pagos.map(({ relacionId }) => relacionId),
        ...relacionesLiquidadas.map(({ relacionId }) => relacionId),
      ]),
    ];
    const saldos = await this.provisiones.saldosBloqueando(relacionIds, fechaDeDevengo);
    const cargos = repartirCargos(pagos, { saldos, registrarProvisiones: politica.registrarProvisiones });
    const cargado = cargadoPorLlave(pagos, cargos);
    const liberaciones = await this.liberaciones(datos, { saldos, cargado });
    const movimientos = [
      ...devengos(filas, politica),
      ...movimientosDeCargo(pagos, cargos),
      ...movimientosDeLiberacion(liberaciones),
    ];
    return { cargos, movimientos, liberaciones: liberaciones.map(({ liberacion }) => liberacion) };
  }

  /** Invierte lo guardado sin recalcular: los cargos de cada línea salen de lo que la planilla cargó al aprobarse. */
  async paraAnular(datos: {
    planillaId: string;
    filas: readonly LineaParaElEvento[];
  }): Promise<Map<number, CargoDeLinea>> {
    const guardados = await this.provisiones.deLaPlanilla(datos.planillaId);
    const saldos = new Map<string, number>();
    for (const { relacionId, tipo, clase, montoCentavos } of guardados) {
      if (clase === 'cargo') saldos.set(llaveDeSaldo(relacionId, tipo), montoCentavos);
    }
    return repartirCargos(pagosContraProvision(datos.filas), { saldos, registrarProvisiones: true });
  }

  /** Lo que se libera: el saldo que queda en un finiquito (las cuatro) o en el aguinaldo y Bono 14 pagados con «liberar al pagar». */
  private async liberaciones(
    { relacionesLiquidadas, filas, politica }: DatosDeLaPlanilla,
    { saldos, cargado }: { saldos: ReadonlyMap<string, number>; cargado: ReadonlyMap<string, number> },
  ): Promise<{ relacionId: string; liberacion: LiberacionEnElEvento }[]> {
    const alTerminar = liberarAlTerminar(
      relacionesLiquidadas.map(({ relacionId }) => relacionId),
      { saldos, cargados: cargado },
    );
    const alPagar =
      politica.sobranteDeProvision === 'liberar_al_pagar' && relacionesLiquidadas.length === 0
        ? sobranteDeAnuales(filas, { saldos, cargado })
        : [];
    const conceptos = await this.provisiones.conceptosDeProvision();
    return [...alTerminar, ...alPagar].flatMap((sobrante) => {
      const conceptoId = conceptos.get(sobrante.tipo);
      const fila = filas.find((candidata) => candidata.relacionId === sobrante.relacionId);
      if (conceptoId === undefined || fila === undefined) return [];
      return [{ relacionId: sobrante.relacionId, liberacion: aLiberacion({ sobrante, conceptoId, fila, politica }) }];
    });
  }
}

function aLiberacion(datos: {
  sobrante: { tipo: TipoDeProvision; montoCentavos: number };
  conceptoId: string;
  fila: LineaParaElEvento;
  politica: PoliticaContable;
}): LiberacionEnElEvento {
  const { sobrante, conceptoId, fila, politica } = datos;
  const { destino, localidadId } = fila;
  const terceroId = politica.detalleDeProvisiones === 'por_trabajador' ? fila.terceroId : null;
  const { tipo, montoCentavos } = sobrante;
  return { conceptoId, tipo, destino, localidadId, moduloDeRubro: null, terceroId, montoCentavos };
}

const TIPOS_ANUALES: readonly TipoDeProvision[] = ['aguinaldo', 'bono_14'];

/** Al pagar aguinaldo o Bono 14 completo, lo que sobra de su provisión se libera (`sobrante_de_provision = liberar_al_pagar`). */
function sobranteDeAnuales(
  filas: readonly LineaParaElEvento[],
  { saldos, cargado }: { saldos: ReadonlyMap<string, number>; cargado: ReadonlyMap<string, number> },
) {
  const relaciones = new Set(
    filas.flatMap(({ relacionId, naturaleza }) => {
      const tipo = tipoQueCancela(naturaleza);
      return tipo !== null && TIPOS_ANUALES.includes(tipo) ? [relacionId] : [];
    }),
  );
  return liberarAlTerminar([...relaciones], { saldos, cargados: cargado, tipos: TIPOS_ANUALES });
}

function cargadoPorLlave(pagos: readonly PagoContraProvision[], cargos: ReadonlyMap<number, CargoDeLinea>) {
  const cargado = new Map<string, number>();
  for (const { indice, relacionId, tipo } of pagos) {
    const llave = llaveDeSaldo(relacionId, tipo);
    cargado.set(llave, (cargado.get(llave) ?? 0) + (cargos.get(indice)?.contraProvisionCentavos ?? 0));
  }
  return cargado;
}

function movimientosDeCargo(pagos: readonly PagoContraProvision[], cargos: ReadonlyMap<number, CargoDeLinea>) {
  const suma = new Map<string, MovimientoDeProvision>();
  for (const { indice, relacionId, tipo } of pagos) {
    const montoCentavos = cargos.get(indice)?.contraProvisionCentavos ?? 0;
    if (montoCentavos > 0) sumar(suma, { relacionId, tipo, clase: 'cargo', montoCentavos });
  }
  return [...suma.values()];
}

function movimientosDeLiberacion(
  liberaciones: readonly { relacionId: string; liberacion: LiberacionEnElEvento }[],
): MovimientoDeProvision[] {
  return liberaciones.map(({ relacionId, liberacion }) => ({
    relacionId,
    tipo: liberacion.tipo,
    clase: 'liberacion' as const,
    montoCentavos: liberacion.montoCentavos,
  }));
}
