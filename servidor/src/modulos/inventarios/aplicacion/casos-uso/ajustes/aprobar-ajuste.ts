import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  apruebaPorExcepcion,
  exigirOtroAprobador,
  exigirPorAprobar,
  permiteLoPropio,
} from '../../../dominio/ajuste.js';
import { MotivoParaAprobarLoPropio } from '../../../dominio/errores-de-ajuste.js';
import { textoOpcional } from '../../../dominio/plan-de-documento.js';
import { ajusteSegunLaVista, type AjusteDto } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { AjusteGuardado } from '../../puertos/repositorio-de-ajustes.js';
import { avisosDeLoYaFacturado } from '../soporte-y-factura/avisos-al-corregir-facturado.js';
import { AprobadorDeAjuste } from './aprobador-de-ajuste.js';
import type { DependenciasDeAjustes } from './dependencias-de-ajustes.js';

/** Busca un ajuste y toma su fila hasta el fin de la transacción: dos acciones sobre el mismo ajuste no se cruzan. */
export async function buscarBloqueando(dependencias: DependenciasDeAjustes, ajusteId: string): Promise<AjusteGuardado> {
  const ajuste = await dependencias.ajustes.buscar(ajusteId, { bloquear: true });
  if (!ajuste) throw new RecursoNoEncontrado('El ajuste');
  return ajuste;
}

const MAXIMO_DEL_MOTIVO = 300;

export interface PedidoDeAprobacion {
  ajusteId: string;
  /** Solo quien aprueba la pérdida que anotó. */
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
   * aprobación (§6.9) o que sea una pérdida de producción y tenga `ajustes.aprobar-perdidas-propias`: entonces escribe
   * el motivo y queda auditado.
   * @throws RecursoNoEncontrado si no existe o no se ve su bodega.
   * @throws AjusteNoPorAprobar, AprobarLoPropio, MotivoParaAprobarLoPropio, MesCerrado, ExistenciaNegativa,
   * CostoManualRequerido.
   */
  async ejecutar(operador: Operador, pedido: PedidoDeAprobacion, vista: VistaDelKardex): Promise<AjusteDto> {
    const { unidadDeTrabajo, publicadorEventos, consultasDeAjustes } = this.dependencias;
    const dto = await unidadDeTrabajo.ejecutar(operador, async () => {
      const ajuste = await buscarBloqueando(this.dependencias, pedido.ajusteId);
      exigirPorAprobar(ajuste.estado);
      const motivo = await this.motivoSiEsSuyo(operador, ajuste, pedido.motivo);
      const aprobado = await this.aprobador.aprobar(operador, ajuste, { motivo });
      const dto = await consultasDeAjustes.obtener(pedido.ajusteId);
      await publicadorEventos.publicar(aprobado.eventos);
      const facturado = await avisosDeLoYaFacturado(this.dependencias, ajuste.lineas);
      return { ...dto, avisos: [...aprobado.avisos, ...facturado] };
    });
    return ajusteSegunLaVista(dto, vista);
  }

  /** El motivo de quien aprueba lo suyo por excepción, que va a la auditoría; sin excepción no lo lleva. */
  private async motivoSiEsSuyo(operador: Operador, ajuste: AjusteGuardado, escrito?: string) {
    const reglas = await this.dependencias.politica.paraEmpresa(operador);
    const { creadoPor, origen } = ajuste;
    exigirOtroAprobador({ creadoPor, aprobador: operador.usuarioId, permitido: permiteLoPropio(reglas, origen) });
    if (!apruebaPorExcepcion(reglas, ajuste, operador.usuarioId)) return undefined;
    const motivo = textoOpcional(escrito ?? null, 'Motivo', MAXIMO_DEL_MOTIVO);
    if (motivo === null) throw new MotivoParaAprobarLoPropio();
    return motivo;
  }
}
