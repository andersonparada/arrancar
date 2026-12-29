import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { FormaInvalida } from '../../../dominio/forma-de-venta.js';
import type {
  DependenciasDeFormasConCertificador,
  FormaConCertificadorDto,
} from '../../puertos/puertos-de-formas-con-certificador.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

interface CambioDeEstado {
  formaId: string;
  activa: boolean;
}

export class CambiarEstadoDeFormaConCertificador extends CasoDeUsoConFuncion<CambioDeEstado, FormaConCertificadorDto> {
  readonly requisito = exento('Catálogo de configuración: inactivarla siempre se puede');

  constructor(private readonly dependencias: DependenciasDeFormasConCertificador) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado, o FormaInvalida al reactivarla sin conexión activa. */
  protected async correr(operador: Operador, { formaId, activa }: CambioDeEstado): Promise<FormaConCertificadorDto> {
    const { repositorio, modulos, auditoria } = this.dependencias;
    await modulos.exigirActivos(operador);
    const anterior = await repositorio.buscar(formaId);
    if (!anterior) throw new RecursoNoEncontrado('La forma de venta');
    if (activa && !(await repositorio.conexionDisponible(anterior.conexionId))) {
      throw new FormaInvalida('La conexión de esta forma ya no está activa.');
    }
    await repositorio.cambiarEstado(formaId, activa);
    await auditarCambioDeEstado(auditoria, {
      recurso: 'cuentas-por-cobrar.formas',
      registroId: formaId,
      anterior,
      activoAntes: anterior.activa,
      activoDespues: activa,
    });
    return { ...anterior, activa };
  }
}
