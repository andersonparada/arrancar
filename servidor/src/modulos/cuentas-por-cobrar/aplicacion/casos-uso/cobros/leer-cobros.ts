import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { MEDIOS_DE_COBRO, type MedioDeCobro } from '../../../dominio/cobros/medios-del-cobro.js';
import {
  cobroDto,
  reciboDeCobroDto,
  type CobroConDetalleDto,
  type CobroDto,
  type ReciboDeCobroDto,
} from '../../dto/cobro.dto.js';
import type { FilaDeCobro, FiltroDeCobros, PaginacionDeCobros } from '../../puertos/puertos-de-cobros.js';
import type { DependenciasDeLeerCobros } from '../../apoyo/cobros/dependencias-de-cobros.js';
import { detalleDelCobro, filaDelCobro } from '../../apoyo/cobros/detalle-del-cobro.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

/** La lista de cobros, los más nuevos primero. */
export class ListarCobros extends CasoDeUsoConFuncion<
  { filtro: FiltroDeCobros; paginacion: PaginacionDeCobros },
  { filas: CobroDto[]; total: number }
> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLeerCobros) {
    super(dependencias.guardia);
  }

  protected async correr(
    operador: Operador,
    { filtro, paginacion }: { filtro: FiltroDeCobros; paginacion: PaginacionDeCobros },
  ): Promise<{ filas: CobroDto[]; total: number }> {
    const { cobros } = this.dependencias;
    const { filas, total } = await cobros.listar(filtro, paginacion);
    return { filas: filas.map(cobroDto), total };
  }
}

/** Un cobro con lo que aplicó y retuvo. @throws RecursoNoEncontrado */
export class ObtenerCobro extends CasoDeUsoConFuncion<string, CobroConDetalleDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLeerCobros) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, id: string): Promise<CobroConDetalleDto> {
    const { cobros } = this.dependencias;
    return detalleDelCobro(cobros, id);
  }
}

/** El recibo de cobro para imprimir (§8.3 paso 6): sin efecto fiscal y con las retenciones en línea aparte. @throws RecursoNoEncontrado */
export class ObtenerReciboDeCobro extends CasoDeUsoConFuncion<string, ReciboDeCobroDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLeerCobros) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, id: string): Promise<ReciboDeCobroDto> {
    const { cobros } = this.dependencias;
    const fila = await filaDelCobro(cobros, id);
    const [aplicaciones, retenciones] = await Promise.all([cobros.aplicacionesDe(id), cobros.retencionesDe(id)]);
    return reciboDeCobroDto(fila, { aplicaciones, retenciones });
  }
}

export interface CobroDirectoDelReporteDto extends CobroDto {
  /** Quién vendió lo que este cobro abonó. */
  vendedores: string[];
  /** Si lo abonado fue venta formal (FEL), de control, o ambas. */
  clases: Array<'formal' | 'control'>;
}

export interface ReporteDeCobrosDirectosDto {
  desde: string;
  hasta: string;
  cobros: CobroDirectoDelReporteDto[];
  /** Lo cobrado por cada medio dentro del período. */
  totalesPorMedio: Record<MedioDeCobro, string>;
  /** Efectivo y cheques cobrados sin caja en el período (dato aparte del saldo). */
  efectivoYChequesDelPeriodo: string;
  /** Saldo de «Valores por depositar» al `hasta`: todo el efectivo y los cheques directos vigentes hasta esa fecha (se pide un conteo al cierre del mes). */
  valoresPorDepositar: string;
}

function totalesDe(filas: FilaDeCobro[]) {
  const porMedio = new Map<string, number>(MEDIOS_DE_COBRO.map((medio) => [medio, 0]));
  for (const { cobro } of filas) porMedio.set(cobro.medio!, (porMedio.get(cobro.medio!) ?? 0) + cobro.montoCentavos);
  const delPeriodo = (porMedio.get('efectivo') ?? 0) + (porMedio.get('cheque') ?? 0);
  return {
    totalesPorMedio: Object.fromEntries(
      MEDIOS_DE_COBRO.map((medio) => [medio, deCentavos(porMedio.get(medio) ?? 0)]),
    ) as Record<MedioDeCobro, string>,
    efectivoYChequesDelPeriodo: deCentavos(delPeriodo),
  };
}

/** El reporte «Cobrado sin caja ni banco» (§24.8-E, condición 5): no se puede apagar. */
export class ReporteDeCobrosDirectos extends CasoDeUsoConFuncion<
  { desde: string; hasta: string },
  ReporteDeCobrosDirectosDto
> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeLeerCobros) {
    super(dependencias.guardia);
  }

  protected async correr(
    operador: Operador,
    rango: { desde: string; hasta: string },
  ): Promise<ReporteDeCobrosDirectosDto> {
    const { cobros } = this.dependencias;
    const filas = await cobros.directosDelRango(rango);
    const [saldo, origenes] = await Promise.all([
      cobros.valoresPorDepositarAl(rango.hasta),
      cobros.origenDeVentaDe(filas.map(({ cobro }) => cobro.id)),
    ]);
    return {
      ...rango,
      cobros: filas.map((fila) => ({
        ...cobroDto(fila),
        vendedores: origenes.get(fila.cobro.id)?.vendedores ?? [],
        clases: origenes.get(fila.cobro.id)?.clases ?? [],
      })),
      ...totalesDe(filas),
      valoresPorDepositar: deCentavos(saldo),
    };
  }
}
