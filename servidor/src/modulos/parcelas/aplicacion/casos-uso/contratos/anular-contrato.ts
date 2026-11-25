import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FichaDeContratoDto, SolicitudDeAnulacionDeContrato } from '../../dto/contrato.dto.js';
import { contratoExistente, RECURSO_DE_CONTRATOS, type DependenciasDeContratos } from './dependencias-de-contratos.js';
import { publicarContratoAnulado } from './eventos-de-contratos.js';
import { fichaDelContrato } from './ficha-del-contrato.js';
import { quitarLosUsosDelContrato } from './usos-del-contrato.js';

interface AnulacionDeContrato {
  contratoId: string;
  solicitud: SolicitudDeAnulacionDeContrato;
}

export class AnularContrato {
  constructor(private readonly dependencias: DependenciasDeContratos) {}

  /**
   * Anula un contrato vigente registrado por error: queda como rastro, con su motivo, y se quitan los usos cedidos que
   * abrió. La auditoría guarda cómo estaba.
   * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
   * @throws ContratoNoVigente si ya está terminado o anulado.
   * @throws ErrorEsperado de un módulo de rubro si no deja quitar el uso cedido.
   */
  ejecutar(operador: Operador, { contratoId, solicitud }: AnulacionDeContrato): Promise<FichaDeContratoDto> {
    const { unidadDeTrabajo, contratos, consultasDeContratos, auditoria, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const contrato = await contratoExistente(contratos, contratoId);
      const anterior = await consultasDeContratos.obtener(contratoId);
      contrato.anular({ motivo: solicitud.motivo, usuarioId: operador.usuarioId, cuando: new Date() });
      await contratos.guardar(contrato);
      await quitarLosUsosDelContrato(this.dependencias, operador, contratoId);
      await auditoria.registrar({
        recurso: RECURSO_DE_CONTRATOS,
        registroId: contratoId,
        accion: 'anular',
        anterior,
        motivo: solicitud.motivo,
      });
      await publicarContratoAnulado(this.dependencias, contrato, await reloj.hoy(operador));
      return fichaDelContrato(this.dependencias, operador, contratoId);
    });
  }
}
