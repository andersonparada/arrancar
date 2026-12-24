import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirControlesCoherentes, type ControlesDeVentas } from '../../../dominio/controles-de-ventas.js';
import type { DependenciasDeControles } from '../../apoyo/controles/dependencias-de-controles.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

/** Los controles escritos y, si se cambia uno auditado (topes, crédito, vencidos), por qué. */
export type PeticionDeControles = ControlesDeVentas & { motivo?: string | undefined };

/**
 * Guarda los controles de ventas y caja de la empresa (`controles.configurar`, S-23). `configuracion.gestionar` es solo de
 * superacceso, así que los cambia esta ruta propia. Si algo cambia, audita `configurar` con el antes y el después, y
 * cada variable auditada deja además su rastro permanente con el motivo, todo en la misma transacción.
 */
export class GuardarControles extends CasoDeUsoConFuncion<PeticionDeControles, ControlesDeVentas> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeControles) {
    super(dependencias.guardia);
  }

  /** Sin los alcances del operador: el rastro de la configuración se une a esta transacción con solo estos datos. */
  protected override contextoDe({ cuentaId, empresaId, usuarioId }: Operador): Operador {
    return { cuentaId, empresaId, usuarioId } as Operador;
  }

  /** @throws ControlesInvalidos si no son coherentes; MotivoDeConfiguracionRequerido si falta el motivo. */
  protected async correr(
    operador: Operador,
    { motivo, ...controles }: PeticionDeControles,
  ): Promise<ControlesDeVentas> {
    const { auditoria, configuracion } = this.dependencias;
    exigirControlesCoherentes(controles);
    const antes = await configuracion.de(operador);
    if (JSON.stringify(antes) !== JSON.stringify(controles)) {
      await auditoria.registrar({
        recurso: 'cuentas-por-cobrar.controles',
        registroId: operador.empresaId,
        accion: 'configurar',
        anterior: { antes, despues: controles },
        motivo: motivo || null,
      });
    }
    await configuracion.guardar(operador, controles, motivo);
    return controles;
  }
}
