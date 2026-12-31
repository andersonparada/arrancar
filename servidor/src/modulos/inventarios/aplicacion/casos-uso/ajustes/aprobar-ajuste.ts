import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirOtroAprobador, exigirPorAprobar, motivoDeAprobacion } from '../../../dominio/ajuste.js';
import { MotivoParaAprobarLoPropio } from '../../../dominio/errores-de-ajuste.js';
import { textoOpcional } from '../../../dominio/plan-de-documento.js';
import { ajusteSegunLaVista, type AjusteDto } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { AjusteGuardado } from '../../puertos/repositorio-de-ajustes.js';
import { avisosDeLoYaFacturado } from '../soporte-y-factura/avisos-al-corregir-facturado.js';
import { AprobadorDeAjuste } from './aprobador-de-ajuste.js';
import type { DependenciasDeAjustes } from './dependencias-de-ajustes.js';
import { sobreLoPropio } from './sobre-lo-propio.js';

/** Busca un ajuste y toma su fila hasta el fin de la transacción: dos acciones sobre el mismo ajuste no se cruzan. */
export async function buscarBloqueando(dependencias: DependenciasDeAjustes, ajusteId: string): Promise<AjusteGuardado> {
  const ajuste = await dependencias.ajustes.buscar(ajusteId, { bloquear: true });
  if (!ajuste) throw new RecursoNoEncontrado('El ajuste');
  return ajuste;
}

const MAXIMO_DEL_MOTIVO = 300;

export interface PedidoDeAprobacion {
  ajusteId: string;
  /** Solo el dueño que aprueba lo que él mismo registró. */
  motivo?: string | undefined;
}

export class AprobarAjuste {
  private readonly aprobador: AprobadorDeAjuste;

  constructor(private readonly dependencias: DependenciasDeAjustes) {
    this.aprobador = new AprobadorDeAjuste(dependencias);
  }

  /**
   * Aprueba un ajuste por aprobar (§6.9, `ajustes.aprobar`): crea su documento del kardex y publica `ajuste_aprobado`
   * al confirmar. Con `aprobar_lo_propio = false`, quien lo registró no lo aprueba, salvo que la empresa apague la
   * aprobación (§6.9) o que sea el dueño nombrado: entonces escribe el motivo y queda marcado y auditado.
   * @throws RecursoNoEncontrado si no existe o no se ve su bodega.
   * @throws AjusteNoPorAprobar, AprobarLoPropio, MotivoParaAprobarLoPropio, MesCerrado, ExistenciaNegativa,
   * CostoManualRequerido.
   */
  async ejecutar(operador: Operador, pedido: PedidoDeAprobacion, vista: VistaDelKardex): Promise<AjusteDto> {
    const { unidadDeTrabajo, publicadorEventos, consultasDeAjustes } = this.dependencias;
    const dto = await unidadDeTrabajo.ejecutar(operador, async () => {
      const ajuste = await buscarBloqueando(this.dependencias, pedido.ajusteId);
      exigirPorAprobar(ajuste.estado);
      const delDueno = await this.revisarQuienAprueba(operador, ajuste, pedido.motivo);
      const aprobado = await this.aprobador.aprobar(operador, ajuste, delDueno);
      const dto = await consultasDeAjustes.obtener(pedido.ajusteId);
      await publicadorEventos.publicar(aprobado.eventos);
      const facturado = await avisosDeLoYaFacturado(this.dependencias, ajuste.lineas);
      return { ...dto, avisos: [...aprobado.avisos, ...facturado] };
    });
    return ajusteSegunLaVista(dto, vista);
  }

  /** Lo que acompaña la aprobación del dueño que aprueba lo suyo; a los demás, nada. */
  private async revisarQuienAprueba(operador: Operador, ajuste: AjusteGuardado, escrito?: string) {
    const { creadoPor } = ajuste;
    const { permitido, porElDueno } = await sobreLoPropio(this.dependencias.politica, operador, creadoPor);
    exigirOtroAprobador({ creadoPor, aprobador: operador.usuarioId, permitido });
    if (!porElDueno) return {};
    const motivo = textoOpcional(escrito ?? null, 'Motivo', MAXIMO_DEL_MOTIVO);
    if (motivo === null) throw new MotivoParaAprobarLoPropio();
    return { porElDueno, motivo: motivoDeAprobacion(motivo, porElDueno) };
  }
}
