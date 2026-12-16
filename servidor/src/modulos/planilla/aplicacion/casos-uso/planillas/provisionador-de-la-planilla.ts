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
import { indemnizacionSeLibera } from '../../../dominio/provisiones/indemnizacion-en-la-terminacion.js';
import {
  liberarAlTerminar,
  sobranteDeAnuales,
  type AnualPagado,
  type RelacionALiberar,
} from '../../../dominio/provisiones/liberacion.js';
import type { TipoDeProvision } from '../../../dominio/provisiones/movimiento-de-provision.js';
import { esAnual, type TipoAnual } from '../../../dominio/provisiones/periodos-de-prestacion.js';
import type {
  PoliticaContable,
  RepositorioDeProvisiones,
  SaldoDeProvision,
} from '../../puertos/puertos-de-provisiones.js';
import {
  aLiberacion,
  cargadoPorLlave,
  cargosParaContabilidad,
  cortesDelPeriodoCerrado,
  devengos,
  filasPorLlave,
  movimientosDeCargo,
  movimientosDeLiberacion,
  pagosContraProvision,
  saldosPorLlave,
  type MovimientoDeLaPlanilla,
} from './reparto-de-provisiones.js';

/** Lo que la planilla hace con las provisiones: lo cargado por línea, lo que se guarda y lo que se libera. */
export interface PlanDeProvisiones {
  /** Lo que Contabilidad carga contra la provisión; con el registro apagado, nada. */
  cargos: Map<number, CargoDeLinea>;
  movimientos: MovimientoDeLaPlanilla[];
  /** Lo que Contabilidad libera; con el registro apagado, nada (Planilla guarda el movimiento solo para su cómputo). */
  liberaciones: LiberacionEnElEvento[];
}

interface DatosDeLaPlanilla {
  fechaDeDevengo: string;
  filas: readonly LineaParaElEvento[];
  politica: PoliticaContable;
  relacionesLiquidadas: readonly RelacionLiquidadaEnElEvento[];
}

/** Los saldos con los que se decide: el del período cerrado (para el cargo) y el completo (para liberar). */
interface SaldosDeLaPlanilla {
  delPeriodo: SaldoDeProvision[];
  completos: SaldoDeProvision[];
}

type LiberacionDeRelacion = { relacionId: string; liberacion: LiberacionEnElEvento };

const TIPOS_QUE_SIEMPRE_SE_LIBERAN: readonly TipoDeProvision[] = ['aguinaldo', 'bono_14', 'vacaciones'];

/** El cargo a la provisión (C2) y la liberación de lo que sobra (P-33), calculados por Planilla al aprobar (PL-CT). */
export class ProvisionadorDeLaPlanilla {
  constructor(private readonly provisiones: RepositorioDeProvisiones) {}

  /**
   * Calcula con el saldo de antes de la planilla (A8, sin su propio devengo), de toda la cadena de antigüedad, y bloquea
   * las relaciones. El cargo de aguinaldo y Bono 14 solo toca el período de cómputo cerrado.
   */
  async paraAprobar(datos: DatosDeLaPlanilla): Promise<PlanDeProvisiones> {
    const { filas, politica, fechaDeDevengo, relacionesLiquidadas } = datos;
    const contable = politica.registrarProvisiones;
    const pagos = pagosContraProvision(filas);
    const saldos = await this.saldos({ pagos, relacionesLiquidadas, fechaDeDevengo, contable });
    const cargos = repartirCargos(pagos, saldosPorLlave(saldos.delPeriodo));
    const cargado = cargadoPorLlave(pagos, cargos);
    const liberaciones = await this.liberaciones(datos, { pagos, saldos, cargado });
    const movimientos = [
      ...devengos(filas, contable),
      ...movimientosDeCargo(pagos, { cargos, contable }),
      ...movimientosDeLiberacion(liberaciones, contable),
    ];
    return {
      cargos: new Map(cargosParaContabilidad(cargos, filas, politica)),
      movimientos,
      liberaciones: contable ? liberaciones.map(({ liberacion }) => liberacion) : [],
    };
  }

  /** Invierte lo guardado sin recalcular: los cargos de cada línea salen de lo que la planilla cargó al aprobarse. */
  async paraAnular(datos: {
    planillaId: string;
    filas: readonly LineaParaElEvento[];
  }): Promise<Map<number, CargoDeLinea>> {
    const guardados = await this.provisiones.deLaPlanilla(datos.planillaId);
    const saldos = new Map<string, number>();
    for (const { relacionId, tipo, clase, montoCentavos, contable } of guardados) {
      if (clase === 'cargo' && contable) saldos.set(llaveDeSaldo(relacionId, tipo), montoCentavos);
    }
    return repartirCargos(pagosContraProvision(datos.filas), saldos);
  }

  private async saldos(datos: {
    pagos: readonly PagoContraProvision[];
    relacionesLiquidadas: readonly RelacionLiquidadaEnElEvento[];
    fechaDeDevengo: string;
    contable: boolean;
  }): Promise<SaldosDeLaPlanilla> {
    const { pagos, relacionesLiquidadas, fechaDeDevengo, contable } = datos;
    const relacionIds = [
      ...new Set([
        ...pagos.map(({ relacionId }) => relacionId),
        ...relacionesLiquidadas.map(({ relacionId }) => relacionId),
      ]),
    ];
    const consulta = { relacionIds, al: fechaDeDevengo, cadena: true, soloContables: contable };
    const delPeriodo = await this.provisiones.saldosBloqueando({
      ...consulta,
      cortes: cortesDelPeriodoCerrado(fechaDeDevengo),
    });
    return { delPeriodo, completos: await this.provisiones.saldos(consulta) };
  }

  /** Lo que se libera: al terminar una relación y, con «liberar al pagar», el sobrante del aguinaldo o Bono 14 completo. */
  private async liberaciones(
    datos: DatosDeLaPlanilla,
    contexto: {
      pagos: readonly PagoContraProvision[];
      saldos: SaldosDeLaPlanilla;
      cargado: ReadonlyMap<string, number>;
    },
  ): Promise<LiberacionDeRelacion[]> {
    const { relacionesLiquidadas, filas, politica } = datos;
    const { saldos, cargado, pagos } = contexto;
    const alTerminar = liberarAlTerminar(relacionesALiberar(datos, { saldos: saldos.completos, cargado }), {
      saldos: saldosPorLlave(saldos.completos),
      cargados: cargado,
    });
    const alPagar =
      politica.sobranteDeProvision === 'liberar_al_pagar' && relacionesLiquidadas.length === 0
        ? sobranteDeAnuales(anualesPagados(pagos, { delPeriodo: saldos.delPeriodo, cargado }))
        : [];
    return this.comoLiberaciones([...alTerminar, ...alPagar], { filas, politica });
  }

  /** Cada sobrante con su concepto de provisión y la línea de la persona (su destino y su localidad). */
  private async comoLiberaciones(
    sobrantes: readonly { relacionId: string; tipo: TipoDeProvision; montoCentavos: number }[],
    datos: { filas: readonly LineaParaElEvento[]; politica: PoliticaContable },
  ): Promise<LiberacionDeRelacion[]> {
    const conceptos = await this.provisiones.conceptosDeProvision();
    return sobrantes.flatMap((sobrante) => {
      const conceptoId = conceptos.get(sobrante.tipo);
      const fila = datos.filas.find((candidata) => candidata.relacionId === sobrante.relacionId);
      if (conceptoId === undefined || fila === undefined) return [];
      const { politica } = datos;
      return [{ relacionId: sobrante.relacionId, liberacion: aLiberacion({ sobrante, conceptoId, fila, politica }) }];
    });
  }
}

/** De cada relación liquidada, las provisiones que se liberan: la indemnización solo si su causa no da derecho a ella. */
function relacionesALiberar(
  datos: DatosDeLaPlanilla,
  contexto: { saldos: readonly SaldoDeProvision[]; cargado: ReadonlyMap<string, number> },
): RelacionALiberar[] {
  const filas = filasPorLlave(contexto.saldos);
  return datos.relacionesLiquidadas.map((relacion) => {
    const llave = llaveDeSaldo(relacion.relacionId, 'indemnizacion');
    const libera = indemnizacionSeLibera({
      causaDeFin: relacion.causaDeFin,
      tipoDeContrato: relacion.tipoDeContrato,
      formaCadena: (filas.get(llave)?.miembrosDeLaCadena ?? 1) > 1,
      laPlanillaLaPaga: (contexto.cargado.get(llave) ?? 0) > 0,
      indemnizaEnTodaTerminacion: datos.politica.indemnizacionEnTodaTerminacion,
    });
    const tipos = libera ? [...TIPOS_QUE_SIEMPRE_SE_LIBERAN, 'indemnizacion' as const] : TIPOS_QUE_SIEMPRE_SE_LIBERAN;
    return { relacionId: relacion.relacionId, tipos };
  });
}

/** Cada aguinaldo o Bono 14 que la planilla paga, con lo que Planilla sabe de su período cerrado. */
function anualesPagados(
  pagos: readonly PagoContraProvision[],
  datos: { delPeriodo: readonly SaldoDeProvision[]; cargado: ReadonlyMap<string, number> },
): AnualPagado[] {
  const filas = filasPorLlave(datos.delPeriodo);
  const vistos = new Set<string>();
  return pagos.flatMap(({ relacionId, tipo }) => {
    const llave = llaveDeSaldo(relacionId, tipo);
    if (!esAnual(tipo) || vistos.has(llave)) return [];
    vistos.add(llave);
    const fila = filas.get(llave);
    return [anualPagado({ relacionId, tipo }, fila, datos.cargado.get(llave) ?? 0)];
  });
}

function anualPagado(
  pago: { relacionId: string; tipo: TipoAnual },
  fila: SaldoDeProvision | undefined,
  cargadoAhoraCentavos: number,
): AnualPagado {
  return {
    ...pago,
    saldoDelPeriodoCentavos: fila?.saldoCentavos ?? 0,
    cargadoAhoraCentavos,
    devengadoDelPeriodoCentavos: fila?.devengadoDelPeriodoCentavos ?? 0,
    pagadoAntesCentavos: fila?.pagadoDelPeriodoCentavos ?? 0,
  };
}
