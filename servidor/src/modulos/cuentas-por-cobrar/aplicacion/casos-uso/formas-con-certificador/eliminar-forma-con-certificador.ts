import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDeFormasConCertificador } from '../../puertos/puertos-de-formas-con-certificador.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class EliminarFormaConCertificador extends CasoDeUsoConFuncion<string, void> {
  readonly requisito = exento('Catálogo de configuración: quitar lo que no se usó siempre se puede');

  constructor(private readonly dependencias: DependenciasDeFormasConCertificador) {
    super(dependencias.guardia);
  }

  /** Solo una forma sin ventas. @throws RecursoNoEncontrado o FormaConVentas. */
  protected async correr(operador: Operador, formaId: string): Promise<void> {
    const { repositorio, modulos, auditoria } = this.dependencias;
    await modulos.exigirActivos(operador);
    const anterior = await repositorio.buscar(formaId);
    if (!anterior) throw new RecursoNoEncontrado('La forma de venta');
    await repositorio.eliminar(formaId);
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.formas',
      registroId: formaId,
      accion: 'eliminar',
      anterior,
    });
  }
}
