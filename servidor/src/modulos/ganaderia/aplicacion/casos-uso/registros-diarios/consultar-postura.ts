import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { posturaDe, type AlimentoDelDia, type HuevosDelDia } from '../../../dominio/postura.js';
import { anotaHuevos, type PropiedadesDeRegistroDiario } from '../../../dominio/registro-diario.js';
import type { FiltroDePostura, PosturaDto } from '../../dto/registro-diario.dto.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import { vigentes } from '../movimientos-de-lote/libro-del-lote.js';
import type { DependenciasDeRegistrosDiarios } from './dependencias-de-registros-diarios.js';

const huevosDe = (registros: readonly PropiedadesDeRegistroDiario[]): HuevosDelDia[] =>
  registros.filter(anotaHuevos).map((r) => ({
    fecha: r.fecha,
    buenos: r.huevosBuenos ?? 0,
    sucios: r.huevosSucios ?? 0,
    rotos: r.huevosRotos ?? 0,
  }));

const alimentoDe = (filas: readonly { fecha: string; kilos: string | null }[]): AlimentoDelDia[] =>
  filas.flatMap(({ fecha, kilos }) => (kilos === null ? [] : [{ fecha, centikilos: Math.round(Number(kilos) * 100) }]));

export class ConsultarPostura {
  constructor(private readonly dependencias: DependenciasDeRegistrosDiarios) {}

  /**
   * La postura de un lote en un período (toda su historia si no se dice), con el alimento de los registros y el que
   * salió de bodega.
   * @throws RecursoNoEncontrado si el lote no existe o es de una finca que el operador no ve.
   */
  ejecutar(operador: Operador, { loteId, filtro }: { loteId: string; filtro: FiltroDePostura }): Promise<PosturaDto> {
    const { unidadDeTrabajo, lotes, movimientos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await loteExistente(lotes, loteId);
      const { desde = '', hasta = '9999-12-31' } = filtro;
      const enElPeriodo = <T extends { fecha: string; estado: string }>(filas: T[]) =>
        filas.filter((f) => f.estado === 'vigente' && f.fecha >= desde && f.fecha <= hasta);
      const registros = enElPeriodo(await this.registrosDe(loteId));
      const suministrados = enElPeriodo(await this.dependencias.suministros.listar({ loteId, ...filtro }));
      const deBodega = suministrados.map(({ fecha, kilos }) => ({ fecha, kilos }));
      const deRegistros = registros.map(({ fecha, alimentoKg }) => ({ fecha, kilos: alimentoKg }));
      return posturaDe({
        libro: vigentes(await movimientos.delLote(loteId)),
        huevos: huevosDe(registros),
        alimento: alimentoDe([...deRegistros, ...deBodega]),
      });
    });
  }

  private async registrosDe(loteId: string): Promise<PropiedadesDeRegistroDiario[]> {
    return (await this.dependencias.registros.delLote(loteId)).map((r) => r.instantanea());
  }
}
