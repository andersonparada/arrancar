import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirControlesCoherentes, type ControlesDeVentas } from '../../../dominio/controles-de-ventas.js';
import type { DependenciasDeControles } from '../../apoyo/controles/dependencias-de-controles.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

/**
 * Guarda los controles de ventas y caja de la empresa (`controles.configurar`, S-23). `configuracion.gestionar` es solo de
 * superacceso y no audita, así que los cambia esta ruta propia. Si algo cambia, audita `configurar` con el antes y el
 * después, antes de guardar: si el guardado falla, la auditoría se deshace (la configuración usa su propia conexión).
 */
export class GuardarControles extends CasoDeUsoConFuncion<ControlesDeVentas, ControlesDeVentas> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeControles) {
    super(dependencias.guardia);
  }

  /** @throws ControlesInvalidos si no son coherentes entre sí. */
  protected async correr(operador: Operador, controles: ControlesDeVentas): Promise<ControlesDeVentas> {
    const { auditoria, configuracion } = this.dependencias;
    exigirControlesCoherentes(controles);
    const antes = await configuracion.de(operador);
    if (JSON.stringify(antes) !== JSON.stringify(controles)) {
      await auditoria.registrar({
        recurso: 'cuentas-por-cobrar.controles',
        registroId: operador.empresaId,
        accion: 'configurar',
        anterior: { antes, despues: controles },
      });
    }
    await configuracion.guardar(operador, controles);
    return controles;
  }
}
