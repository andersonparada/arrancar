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
import type { FiltroDeCobros, PaginacionDeCobros } from '../../puertos/puertos-de-cobros.js';
import type { DependenciasDeLeerCobros } from './dependencias-de-cobros.js';
import { detalleDelCobro, filaDelCobro } from './detalle-del-cobro.js';

/** La lista de cobros, los más nuevos primero. */
export class ListarCobros {
  constructor(private readonly dependencias: DependenciasDeLeerCobros) {}

  ejecutar(
    operador: Operador,
    { filtro, paginacion }: { filtro: FiltroDeCobros; paginacion: PaginacionDeCobros },
  ): Promise<{ filas: CobroDto[]; total: number }> {
    const { unidadDeTrabajo, cobros } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { filas, total } = await cobros.listar(filtro, paginacion);
      return { filas: filas.map(cobroDto), total };
    });
  }
}

/** Un cobro con lo que aplicó y retuvo. @throws RecursoNoEncontrado */
export class ObtenerCobro {
  constructor(private readonly dependencias: DependenciasDeLeerCobros) {}

  ejecutar(operador: Operador, id: string): Promise<CobroConDetalleDto> {
    const { unidadDeTrabajo, cobros } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => detalleDelCobro(cobros, id));
  }
}

/** El recibo de cobro para imprimir (§8.3 paso 6): sin efecto fiscal y con las retenciones en línea aparte. @throws RecursoNoEncontrado */
export class ObtenerReciboDeCobro {
  constructor(private readonly dependencias: DependenciasDeLeerCobros) {}

  ejecutar(operador: Operador, id: string): Promise<ReciboDeCobroDto> {
    const { unidadDeTrabajo, cobros } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fila = await filaDelCobro(cobros, id);
      const [aplicaciones, retenciones] = await Promise.all([cobros.aplicacionesDe(id), cobros.retencionesDe(id)]);
      return reciboDeCobroDto(fila, { aplicaciones, retenciones });
    });
  }
}

export interface ReporteDeCobrosDirectosDto {
  desde: string;
  hasta: string;
  cobros: CobroDto[];
  /** Lo cobrado por cada medio. */
  totalesPorMedio: Record<MedioDeCobro, string>;
  /** Efectivo y cheques cobrados sin caja: esperan en «Valores por depositar» (se pide un conteo al cierre del mes). */
  valoresPorDepositar: string;
}

/** El reporte «Cobrado sin caja ni banco» (§24.8-E, condición 5): no se puede apagar. */
export class ReporteDeCobrosDirectos {
  constructor(private readonly dependencias: DependenciasDeLeerCobros) {}

  ejecutar(operador: Operador, rango: { desde: string; hasta: string }): Promise<ReporteDeCobrosDirectosDto> {
    const { unidadDeTrabajo, cobros } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const filas = await cobros.directosDelRango(rango);
      const porMedio = new Map<string, number>(MEDIOS_DE_COBRO.map((medio) => [medio, 0]));
      for (const { cobro } of filas)
        porMedio.set(cobro.medio!, (porMedio.get(cobro.medio!) ?? 0) + cobro.montoCentavos);
      const porDepositar = (porMedio.get('efectivo') ?? 0) + (porMedio.get('cheque') ?? 0);
      return {
        ...rango,
        cobros: filas.map(cobroDto),
        totalesPorMedio: Object.fromEntries(
          MEDIOS_DE_COBRO.map((medio) => [medio, deCentavos(porMedio.get(medio) ?? 0)]),
        ) as Record<MedioDeCobro, string>,
        valoresPorDepositar: deCentavos(porDepositar),
      };
    });
  }
}
