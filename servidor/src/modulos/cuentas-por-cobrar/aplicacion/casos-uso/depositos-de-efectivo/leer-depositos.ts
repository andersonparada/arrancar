import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  diasSinDepositar,
  TRAMOS_DE_ANTIGUEDAD,
  tramoDeAntiguedad,
  type TramoDeAntiguedad,
} from '../../../dominio/cobros/deposito-de-efectivo.js';
import {
  depositoDto,
  reciboPendienteDto,
  type DepositoConRecibosDto,
  type DepositoDeEfectivoDto,
  type ReciboPendienteDto,
} from '../../dto/deposito-de-efectivo.dto.js';
import type { ReciboPendiente } from '../../puertos/puertos-de-depositos.js';
import type { DependenciasDeLeerDepositos } from '../../apoyo/depositos-de-efectivo/dependencias-de-depositos.js';
import { detalleDelDeposito } from '../../apoyo/depositos-de-efectivo/detalle-del-deposito.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

const SOLO_LEE = 'Solo lee; no cambia nada';

/** La lista de depósitos de efectivo, los más nuevos primero. */
export class ListarDepositosDeEfectivo extends CasoDeUsoConFuncion<
  { pagina: number; limite: number },
  { filas: DepositoDeEfectivoDto[]; total: number }
> {
  readonly requisito = exento(SOLO_LEE);

  constructor(private readonly dependencias: DependenciasDeLeerDepositos) {
    super(dependencias.guardia);
  }

  protected async correr(
    _operador: Operador,
    paginacion: { pagina: number; limite: number },
  ): Promise<{ filas: DepositoDeEfectivoDto[]; total: number }> {
    const { filas, total } = await this.dependencias.depositos.listar(paginacion);
    return { filas: filas.map(depositoDto), total };
  }
}

/** Un depósito con los recibos que ligó. @throws RecursoNoEncontrado */
export class ObtenerDepositoDeEfectivo extends CasoDeUsoConFuncion<string, DepositoConRecibosDto> {
  readonly requisito = exento(SOLO_LEE);

  constructor(private readonly dependencias: DependenciasDeLeerDepositos) {
    super(dependencias.guardia);
  }

  protected correr(_operador: Operador, id: string): Promise<DepositoConRecibosDto> {
    return detalleDelDeposito(this.dependencias.depositos, id);
  }
}

export interface ReporteDeEfectivoSinDepositarDto {
  /** El día contra el que se mide la antigüedad. */
  hoy: string;
  recibos: ReciboPendienteDto[];
  total: string;
  porTramo: Record<TramoDeAntiguedad, { cantidad: number; total: string }>;
}

/**
 * El efectivo cobrado directo que aún no se deposita, con su antigüedad (§24.8-E, ampliación del 2026-12-02). Sirve de
 * reporte y de lista para la ventana «Depositar efectivo». No se puede apagar.
 */
export class ReporteDeEfectivoSinDepositar extends CasoDeUsoConFuncion<void, ReporteDeEfectivoSinDepositarDto> {
  readonly requisito = exento(SOLO_LEE);

  constructor(private readonly dependencias: DependenciasDeLeerDepositos) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador): Promise<ReporteDeEfectivoSinDepositarDto> {
    const { depositos, reloj } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    return reporteDe(hoy, await depositos.pendientes());
  }
}

/** Reparte los recibos pendientes por antigüedad y suma cada tramo. */
function reporteDe(hoy: string, pendientes: ReciboPendiente[]): ReporteDeEfectivoSinDepositarDto {
  const porTramo = new Map(TRAMOS_DE_ANTIGUEDAD.map((tramo) => [tramo, { cantidad: 0, centavos: 0 }]));
  const recibos = pendientes.map((recibo) => {
    const dias = diasSinDepositar(recibo.fecha, hoy);
    const tramo = tramoDeAntiguedad(dias);
    const acumulado = porTramo.get(tramo)!;
    acumulado.cantidad += 1;
    acumulado.centavos += recibo.montoCentavos;
    return reciboPendienteDto(recibo, { dias, tramo });
  });
  const total = pendientes.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  const aTexto = (tramo: TramoDeAntiguedad) => {
    const { cantidad, centavos } = porTramo.get(tramo)!;
    return [tramo, { cantidad, total: deCentavos(centavos) }];
  };
  return {
    hoy,
    recibos,
    total: deCentavos(total),
    porTramo: Object.fromEntries(TRAMOS_DE_ANTIGUEDAD.map(aTexto)) as ReporteDeEfectivoSinDepositarDto['porTramo'],
  };
}
