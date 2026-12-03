import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirControlesCoherentes, type ControlesDeVentas } from '../../../dominio/controles-de-ventas.js';
import type { DependenciasDeControles } from './dependencias-de-controles.js';

/**
 * Guarda los controles de ventas y caja de la empresa (`controles.configurar`, S-23). `configuracion.gestionar` es solo de
 * superacceso y no audita, así que los cambia esta ruta propia. Si algo cambia, audita `configurar` con el antes y el
 * después, antes de guardar: si el guardado falla, la auditoría se deshace (la configuración usa su propia conexión).
 */
export class GuardarControles {
  constructor(private readonly dependencias: DependenciasDeControles) {}

  /** @throws ControlesInvalidos si no son coherentes entre sí. */
  async ejecutar(operador: Operador, controles: ControlesDeVentas): Promise<ControlesDeVentas> {
    const { unidadDeTrabajo, auditoria, configuracion } = this.dependencias;
    exigirControlesCoherentes(controles);
    return unidadDeTrabajo.ejecutar(operador, async () => {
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
    });
  }
}
