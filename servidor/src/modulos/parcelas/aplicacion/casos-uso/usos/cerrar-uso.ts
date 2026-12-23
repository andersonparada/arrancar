import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { UsoDeUnContrato } from '../../../dominio/errores-de-uso.js';
import { exigirSinTraslape } from '../../../dominio/periodos-de-uso.js';
import type { FichaDeParcelaDto } from '../../dto/parcela.dto.js';
import type { SolicitudDeCierreDeUso } from '../../dto/uso.dto.js';
import { fichaDeParcela, type DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';
import { cerrarElPeriodo, publicarCambioDeUso } from './cambios-de-uso.js';
import { usoConSuParcela } from './uso-con-su-parcela.js';

interface CierreDeUso {
  usoId: string;
  solicitud: SolicitudDeCierreDeUso;
}

export class CerrarUso {
  constructor(private readonly dependencias: DependenciasDeParcelas) {}

  /**
   * Fija el último día del período. Cerrar uno ya cerrado con otra fecha lo corrige y deja en la auditoría cómo estaba.
   * Si el cierre es nuevo o se adelanta, pregunta a los módulos de rubro con `parcelas.uso_por_cerrar`.
   * @throws RecursoNoEncontrado si no existe o el operador no ve su parcela.
   * @throws UsoConFechasInvertidas si la fecha es anterior al inicio del período.
   * @throws UsosTraslapados si alargarlo choca con el período siguiente.
   * @throws UsoDeUnContrato si lo abrió un contrato otorgado.
   * @throws ErrorEsperado de un módulo de rubro si no deja cerrar el uso.
   */
  ejecutar(operador: Operador, { usoId, solicitud }: CierreDeUso): Promise<FichaDeParcelaDto> {
    const { unidadDeTrabajo, consultasDeUsos, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { parcela, uso } = await usoConSuParcela(this.dependencias, usoId);
      if (uso.contratoId !== null) throw new UsoDeUnContrato();
      const { hasta } = solicitud;
      if (uso.hasta === hasta) return fichaDeParcela(this.dependencias, operador, uso.parcelaId);
      const demas = await consultasDeUsos.listar(uso.parcelaId);
      exigirSinTraslape({ id: uso.id, desde: uso.desde, hasta }, demas);
      const preguntar = uso.hasta === null || hasta < uso.hasta;
      await cerrarElPeriodo(this.dependencias, operador, { uso, hasta, preguntar });
      if (uso.hasta !== null) {
        await auditoria.registrar({ recurso: 'parcelas.usos', registroId: usoId, accion: 'corregir', anterior: uso });
      }
      const cambio = { usoAnterior: uso.uso, usoNuevo: null, desde: sumarDias(hasta, 1) };
      await publicarCambioDeUso(this.dependencias, operador, { parcela, cambio });
      return fichaDeParcela(this.dependencias, operador, uso.parcelaId);
    });
  }
}
