import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  ACCION_DEL_COBRO_DIRECTO,
  hashDelCobroDirecto,
  pideSegundaPersona,
  type OperacionDeCobroDirecto,
} from '../../../dominio/cobros/controles-del-directo.js';
import { avisosDelDineroRecibido } from '../../../dominio/conteos/papeles-atrasados.js';
import { CobroDirectoSinSegundaPersona } from '../../../dominio/cobros/errores-de-anticipos.js';
import type { DatosDeCobroDto } from '../../dto/cobro.dto.js';
import type { AutorizacionesDeOperacion, ConfiguracionDeCobros } from '../../puertos/puertos-de-cobros.js';
import type { AjustesVigentes } from '../../puertos/puertos-de-conteos.js';
import { RECURSO_DE_COBROS } from './dependencias-de-cobros.js';

interface Dependencias {
  configuracion: ConfiguracionDeCobros;
  autorizaciones: AutorizacionesDeOperacion;
  auditoria: Auditoria;
  ajustesDeConteo: AjustesVigentes;
}

/**
 * Los controles de un cobro directo, sin caja ni banco que lo respalden (§24.8-E, VU-P2): sobre el tope de la empresa
 * exige la autorización de una segunda persona, de un solo uso y amarrada a esta operación; y su creación queda en la
 * auditoría con el monto, el medio, el cliente y quien lo registró.
 */
export class ControlesDelDirecto {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * El efectivo sin caja frente a los conteos ya ajustados.
   * @returns los avisos que no bloquean el cobro. @throws DineroYaAnotadoComoSobrante
   */
  async avisosContraAjustes(
    { forma, medio }: { forma: string; medio?: string | null | undefined },
    fecha: string,
  ): Promise<string[]> {
    if (forma !== 'directo' || medio !== 'efectivo') return [];
    return avisosDelDineroRecibido(fecha, await this.dependencias.ajustesDeConteo.desde(fecha));
  }

  /** @throws CobroDirectoSinSegundaPersona si pasa del tope y no hay autorización válida. */
  async exigirSegundaPersona(
    operador: Operador,
    { operacion, autorizacionId }: { operacion: OperacionDeCobroDirecto; autorizacionId: string | undefined },
  ): Promise<void> {
    const { configuracion, autorizaciones } = this.dependencias;
    const tope = await configuracion.topeDelDirectoCentavos(operador);
    if (!pideSegundaPersona(operacion.montoCentavos, tope)) return;
    const consumida =
      autorizacionId !== undefined &&
      (await autorizaciones.consumir(operador, {
        autorizacionId,
        accion: ACCION_DEL_COBRO_DIRECTO,
        hash: hashDelCobroDirecto(operacion),
      }));
    if (!consumida) throw new CobroDirectoSinSegundaPersona();
  }

  /** Deja rastro del cobro directo creado; `registradoPor` es el usuario de la transacción. */
  auditarLaCreacion(cobro: DatosDeCobroDto): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_COBROS,
      registroId: cobro.id,
      accion: 'crear',
      anterior: cobro,
    });
  }
}
