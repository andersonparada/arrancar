import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { MargenDeMermaYaAnulado, MermaSinAlcanceTotal } from '../../../dominio/errores-de-merma.js';
import { textoObligatorio } from '../../../dominio/plan-de-documento.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { MargenDeMermaDto } from '../../dto/margen-de-merma.dto.js';
import { RECURSO_DE_MERMAS, type DependenciasDeMermas } from './dependencias-de-mermas.js';

export interface SolicitudDeAnularMargen {
  margenId: string;
  motivo: string;
}

export class AnularMargenDeMerma {
  constructor(private readonly dependencias: DependenciasDeMermas) {}

  /**
   * Anula con motivo. No cambia lo ya aprobado; un ajuste que esperaba deberá volver a calcular su merma.
   * @throws MermaSinAlcanceTotal, RecursoNoEncontrado, MargenDeMermaYaAnulado.
   */
  ejecutar(operador: Operador, pedido: SolicitudDeAnularMargen, vista: VistaDelKardex): Promise<MargenDeMermaDto> {
    if (!vista.veTodasLasBodegas) throw new MermaSinAlcanceTotal();
    const motivo = textoObligatorio(pedido.motivo, 'Motivo', 300);
    const { unidadDeTrabajo, margenes, consultasDeMargenes, reloj, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await margenes.bloquear(operador);
      const hoy = await reloj.hoy(operador);
      const anterior = await consultasDeMargenes.obtener(pedido.margenId, hoy);
      if (anterior.estado === 'anulado') throw new MargenDeMermaYaAnulado();
      await margenes.anular(pedido.margenId, { usuarioId: operador.usuarioId, ahora: new Date(), motivo });
      await auditoria.registrar({
        recurso: RECURSO_DE_MERMAS,
        registroId: pedido.margenId,
        accion: 'anular',
        motivo,
        anterior,
      });
      return consultasDeMargenes.obtener(pedido.margenId, hoy);
    });
  }
}
