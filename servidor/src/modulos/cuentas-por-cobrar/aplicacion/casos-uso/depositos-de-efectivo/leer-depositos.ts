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
import type { DependenciasDeLeerDepositos } from './dependencias-de-depositos.js';
import { detalleDelDeposito } from './detalle-del-deposito.js';

/** La lista de depósitos de efectivo, los más nuevos primero. */
export class ListarDepositosDeEfectivo {
  constructor(private readonly dependencias: DependenciasDeLeerDepositos) {}

  ejecutar(
    operador: Operador,
    paginacion: { pagina: number; limite: number },
  ): Promise<{ filas: DepositoDeEfectivoDto[]; total: number }> {
    const { unidadDeTrabajo, depositos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { filas, total } = await depositos.listar(paginacion);
      return { filas: filas.map(depositoDto), total };
    });
  }
}

/** Un depósito con los recibos que ligó. @throws RecursoNoEncontrado */
export class ObtenerDepositoDeEfectivo {
  constructor(private readonly dependencias: DependenciasDeLeerDepositos) {}

  ejecutar(operador: Operador, id: string): Promise<DepositoConRecibosDto> {
    const { unidadDeTrabajo, depositos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => detalleDelDeposito(depositos, id));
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
export class ReporteDeEfectivoSinDepositar {
  constructor(private readonly dependencias: DependenciasDeLeerDepositos) {}

  ejecutar(operador: Operador): Promise<ReporteDeEfectivoSinDepositarDto> {
    const { unidadDeTrabajo, depositos, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      return reporteDe(hoy, await depositos.pendientes());
    });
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
