import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FichaDeContratoDto, SolicitudDeTerminacion } from '../../dto/contrato.dto.js';
import { omitirLasPendientes } from './calendario-de-rentas.js';
import { terminarYAvisar } from './aviso-de-cambio-de-contrato.js';
import { contratoParaAuditar } from './contrato-para-auditar.js';
import { contratoExistente, RECURSO_DE_CONTRATOS, type DependenciasDeContratos } from './dependencias-de-contratos.js';
import { publicarContratoTerminado } from './eventos-de-contratos.js';
import { fichaDelContrato } from './ficha-del-contrato.js';
import { cerrarLosUsosDelContrato } from './usos-del-contrato.js';

interface TerminacionDeContrato {
  contratoId: string;
  solicitud: SolicitudDeTerminacion;
}

export class TerminarContrato {
  constructor(private readonly dependencias: DependenciasDeContratos) {}

  /**
   * Termina un contrato vigente en la fecha dada, con su motivo (queda en la auditoría como estaba, con sus cuotas). Las
   * cuotas pendientes que empiezan después de esa fecha pasan a omitidas. Siempre cierra ese
   * día el uso `cedida_a_terceros` que abrió, si lo abrió: dejarlo abierto lo trabaría (lo abierto por un contrato no se cierra a mano).
   * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
   * @throws ContratoNoVigente si ya está terminado o anulado.
   * @throws ContratoInvalido si la fecha es anterior al inicio o falta el motivo.
   * @throws ErrorEsperado de un módulo de rubro si no deja cerrar el uso o si la terminación dejaría renta devengada sin sustento.
   */
  ejecutar(operador: Operador, { contratoId, solicitud }: TerminacionDeContrato): Promise<FichaDeContratoDto> {
    const { unidadDeTrabajo, contratos, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const contrato = await contratoExistente(contratos, contratoId);
      const anterior = await contratoParaAuditar(this.dependencias, contratoId);
      await terminarYAvisar(this.dependencias, operador, { contrato, solicitud, parcelas: anterior.parcelas });
      await contratos.guardar(contrato);
      const omitidas = await omitirLasPendientes(this.dependencias, {
        contrato,
        operador,
        motivo: 'Contrato terminado',
        empezadasDespuesDe: solicitud.fecha,
      });
      await cerrarLosUsosDelContrato(this.dependencias, operador, { contratoId, hasta: solicitud.fecha });
      await auditoria.registrar({
        recurso: RECURSO_DE_CONTRATOS,
        registroId: contratoId,
        accion: 'cerrar',
        anterior,
        motivo: solicitud.motivo,
      });
      await publicarContratoTerminado(this.dependencias, contrato, omitidas);
      return fichaDelContrato(this.dependencias, operador, contratoId);
    });
  }
}
