import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { UsoDeUnContrato } from '../../../dominio/errores-de-uso.js';
import { vispera } from '../../../dominio/periodos-de-uso.js';
import type { FichaDeParcelaDto } from '../../dto/parcela.dto.js';
import { fichaDeParcela, type DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';
import { publicarCambioDeUso } from './cambios-de-uso.js';
import { usoConSuParcela } from './uso-con-su-parcela.js';

export class EliminarUso {
  constructor(private readonly dependencias: DependenciasDeParcelas) {}

  /**
   * Corrige un período cargado por error: lo elimina y deja en la auditoría cómo estaba. Si era el vigente, pregunta a
   * los módulos de rubro con `parcelas.uso_por_cerrar` (como si terminara la víspera de su inicio).
   * @throws RecursoNoEncontrado si no existe o el operador no ve su parcela.
   * @throws ErrorEsperado de un módulo de rubro si no deja quitar el uso.
   */
  ejecutar(operador: Operador, usoId: string): Promise<FichaDeParcelaDto> {
    const { unidadDeTrabajo, usos, avisos, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { parcela, uso } = await usoConSuParcela(this.dependencias, usoId);
      if (uso.contratoId !== null) throw new UsoDeUnContrato();
      if (uso.hasta === null) {
        await avisos.porCerrarUso(operador, {
          parcelaId: uso.parcelaId,
          usoId,
          uso: uso.uso,
          hasta: vispera(uso.desde),
        });
      }
      const entidad = await usos.buscar(Identificador.desde(usoId));
      if (!entidad) throw new RecursoNoEncontrado('El período de uso');
      await usos.eliminar(entidad);
      await auditoria.registrar({ recurso: 'parcelas.usos', registroId: usoId, accion: 'eliminar', anterior: uso });
      const cambio = { usoAnterior: uso.uso, usoNuevo: null, desde: uso.desde };
      await publicarCambioDeUso(this.dependencias, operador, { parcela, cambio });
      return fichaDeParcela(this.dependencias, operador, uso.parcelaId);
    });
  }
}
