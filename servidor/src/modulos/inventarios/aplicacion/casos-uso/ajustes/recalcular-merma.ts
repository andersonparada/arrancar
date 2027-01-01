import { randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirPorAprobar } from '../../../dominio/ajuste.js';
import { SinMermaPorRecalcular } from '../../../dominio/errores-de-merma.js';
import { bajarMerma, type MermaBajada } from '../../../dominio/merma.js';
import { ajusteSegunLaVista, type AjusteDto } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { AjusteGuardado, LineaDeAjusteGuardada } from '../../puertos/repositorio-de-ajustes.js';
import { buscarBloqueando } from './aprobar-ajuste.js';
import { RECURSO_DE_AJUSTES, type DependenciasDeAjustes } from './dependencias-de-ajustes.js';

/** Las líneas de faltante que salen de una merma que solo bajó en parte, al final del ajuste. */
function lineasNuevas(ajuste: AjusteGuardado, { nuevas }: MermaBajada): LineaDeAjusteGuardada[] {
  const ultima = Math.max(...ajuste.lineas.map((linea) => linea.orden));
  return nuevas.map((nueva, indice) => ({
    ...nueva,
    id: randomUUID(),
    orden: ultima + indice + 1,
    causa: 'sin_causa_exceptuada',
    movimientoDeOrigenId: null,
    soporteNumero: null,
    soporteArchivoId: null,
    soporteFecha: null,
    costoTotal: null,
    requiereFactura: false,
    observacion: null,
  }));
}

export class RecalcularMerma {
  constructor(private readonly dependencias: DependenciasDeAjustes) {}

  /**
   * Vuelve a calcular la merma de un ajuste por aprobar con lo vendido y el dictamen de hoy. Solo la baja: lo que ya no
   * se permite pasa a faltante.
   * @throws RecursoNoEncontrado, AjusteNoPorAprobar, SinMermaPorRecalcular.
   */
  async ejecutar(operador: Operador, ajusteId: string, vista: VistaDelKardex): Promise<AjusteDto> {
    const { unidadDeTrabajo, consultasDeAjustes } = this.dependencias;
    const dto = await unidadDeTrabajo.ejecutar(operador, async () => {
      const ajuste = await buscarBloqueando(this.dependencias, ajusteId);
      exigirPorAprobar(ajuste.estado);
      await this.repartir(ajuste);
      return consultasDeAjustes.obtener(ajusteId);
    });
    return ajusteSegunLaVista(dto, vista);
  }

  private async repartir(ajuste: AjusteGuardado): Promise<void> {
    const { almacen, mermas, ajustes, auditoria, consultasDeAjustes } = this.dependencias;
    await almacen.bloquear(ajuste.lineas.map((linea) => linea.articuloId));
    const hoy = await mermas.alAprobar(ajuste.id, ajuste.fecha);
    if (!hoy) throw new SinMermaPorRecalcular();
    const anterior = await consultasDeAjustes.obtener(ajuste.id);
    const bajada = bajarMerma(ajuste.lineas, hoy.permitido);
    await ajustes.repartirMerma(ajuste.id, { cambios: bajada.cambios, nuevas: lineasNuevas(ajuste, bajada) });
    await mermas.repositorio.actualizar(ajuste.id, hoy.calculos);
    await auditoria.registrar({ recurso: RECURSO_DE_AJUSTES, registroId: ajuste.id, accion: 'corregir', anterior });
  }
}
