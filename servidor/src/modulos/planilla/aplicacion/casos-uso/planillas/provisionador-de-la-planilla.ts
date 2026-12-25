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
import type { PeriodoDeLaPlanilla } from '../../../dominio/provisiones/devengo-por-periodos.js';
import { liberarAlTerminar } from '../../../dominio/provisiones/liberacion.js';
import type { TipoDeProvision } from '../../../dominio/provisiones/movimiento-de-provision.js';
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
  devengos as devengosDeLasFilas,
  movimientosDeCargo,
  movimientosDeLiberacion,
  pagosContraProvision,
  saldosDelFiniquito,
  saldosParaElCargo,
  type MovimientoDeLaPlanilla,
} from './reparto-de-provisiones.js';
import {
  devengosDelPeriodoCerrado,
  periodoCerradoConElDevengoPropio,
  repartirDevengosEnPeriodos,
} from './periodo-cerrado-de-provisiones.js';
import { relacionesALiberar } from './sobrantes-de-provision.js';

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
  /** El período de la planilla; sin él se toma el día de la fecha de devengo. */
  periodo?: PeriodoDeLaPlanilla;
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

/** Los devengos de la planilla repartidos entre el período cerrado y el nuevo, y el período cerrado con su parte. */
function devengosYPeriodoCerrado(datos: DatosDeLaPlanilla, delPeriodo: readonly SaldoDeProvision[]) {
  const { filas, politica, fechaDeDevengo } = datos;
  const periodo = datos.periodo ?? { desde: fechaDeDevengo, hasta: fechaDeDevengo };
  const devengos = devengosDeLasFilas(filas, politica.registrarProvisiones);
  const devengado = repartirDevengosEnPeriodos(devengos, { fechaDeDevengo, periodo });
  const periodoCerrado = periodoCerradoConElDevengoPropio(
    delPeriodo,
    devengosDelPeriodoCerrado(devengado, fechaDeDevengo),
  );
  return { devengado, periodoCerrado };
}

/** El cargo a la provisión (C2) y la liberación de lo que sobra (P-33), calculados por Planilla al aprobar (PL-CT). */
export class ProvisionadorDeLaPlanilla {
  constructor(private readonly provisiones: RepositorioDeProvisiones) {}

  /**
   * Calcula con el saldo de antes de la planilla (A8, sin su propio devengo), de toda la cadena de antigüedad, y bloquea
   * las relaciones. En la planilla ordinaria el cargo de aguinaldo y Bono 14 solo toca el período de cómputo cerrado; en
   * el finiquito carga el saldo completo de la cadena con el devengo de la misma planilla (§34, revisión de PL-CT): lo
   * proporcional del período abierto es la misma deuda que se provisionó mes a mes.
   */
  async paraAprobar(datos: DatosDeLaPlanilla): Promise<PlanDeProvisiones> {
    const { filas, politica, fechaDeDevengo, relacionesLiquidadas } = datos;
    const contable = politica.registrarProvisiones;
    const pagos = pagosContraProvision(filas);
    const saldos = await this.saldos({ pagos, relacionesLiquidadas, fechaDeDevengo, contable });
    const { devengado, periodoCerrado } = devengosYPeriodoCerrado(datos, saldos.delPeriodo);
    const delFiniquito = saldosDelFiniquito(saldos.completos, { devengado, relacionesLiquidadas });
    const cargos = repartirCargos(pagos, saldosParaElCargo(periodoCerrado, { delFiniquito, relacionesLiquidadas }));
    const cargado = cargadoPorLlave(pagos, cargos);
    const liberaciones = await this.liberaciones(datos, { saldos, delFiniquito, cargado });
    const movimientos = [
      ...devengado,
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

  /**
   * Lo que se libera: al terminar una relación, lo que sobra de sus provisiones. Liberar al pagar el aguinaldo o el Bono 14
   * necesita el monto legal del período que calcula el motor (§34, punto 6) y todavía no existe: queda para el ajuste del cierre.
   */
  private async liberaciones(
    datos: DatosDeLaPlanilla,
    contexto: {
      saldos: SaldosDeLaPlanilla;
      delFiniquito: ReadonlyMap<string, number>;
      cargado: ReadonlyMap<string, number>;
    },
  ): Promise<LiberacionDeRelacion[]> {
    const { filas, politica } = datos;
    const { saldos, cargado, delFiniquito } = contexto;
    const alTerminar = liberarAlTerminar(relacionesALiberar(datos, { saldos: saldos.completos, cargado }), {
      saldos: delFiniquito,
      cargados: cargado,
    });
    return this.comoLiberaciones(alTerminar, { filas, politica });
  }

  /** Cada sobrante con su concepto de provisión y la línea de la persona (su destino y su localidad). */
  private async comoLiberaciones(
    sobrantes: readonly { relacionId: string; tipo: TipoDeProvision; montoCentavos: number }[],
    datos: { filas: readonly LineaParaElEvento[]; politica: PoliticaContable },
  ): Promise<LiberacionDeRelacion[]> {
    const conceptos = await this.provisiones.conceptosDeProvision();
    return sobrantes.flatMap((sobrante) => {
      const conceptoId = conceptos.get(sobrante.tipo);
      const suyas = datos.filas.filter((candidata) => candidata.relacionId === sobrante.relacionId);
      // La liberación va al destino de la persona; las partes de sus tarjetas son solo de sus líneas.
      const fila = suyas.find(({ deLaPersona }) => deLaPersona) ?? suyas[0];
      if (conceptoId === undefined || fila === undefined) return [];
      const { politica } = datos;
      return [{ relacionId: sobrante.relacionId, liberacion: aLiberacion({ sobrante, conceptoId, fila, politica }) }];
    });
  }
}
