import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  FechaDeFinAnteriorALaAutorizacion,
  TerminacionConProteccionRegistrada,
  type IntentoDeTerminacionRechazado,
} from '../../../dominio/errores-de-proteccion-de-maternidad.js';
import { RECURSO_DE_PROTECCION } from '../proteccion-de-maternidad/dependencias-de-proteccion.js';
import type { DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';

type RechazoDeProteccion = TerminacionConProteccionRegistrada | FechaDeFinAnteriorALaAutorizacion;

const esRechazoDeProteccion = (error: unknown): error is RechazoDeProteccion =>
  error instanceof TerminacionConProteccionRegistrada || error instanceof FechaDeFinAnteriorALaAutorizacion;

/**
 * Cada rechazo de la regla de protección deja su rastro en `core.auditoria` (recurso `planilla.embarazo-y-lactancia`, acción
 * `intento_de_terminar`), aunque la terminación se haya deshecho: quien sondea quién está protegido queda trazado (H3).
 * El rastro va en una unidad de trabajo aparte, abierta después de que la primera ya se deshizo.
 */
export class RastroDeIntentosDeTerminacion {
  constructor(private readonly dependencias: Pick<DependenciasDeTrabajadores, 'unidadDeTrabajo' | 'auditoria'>) {}

  /** Ejecuta la terminación; si la regla de protección la rechaza, anota los intentos y vuelve a lanzar el mismo error. */
  async conRastro<T>(operador: Operador, terminacion: () => Promise<T>): Promise<T> {
    try {
      return await terminacion();
    } catch (error) {
      if (esRechazoDeProteccion(error)) await this.anotar(operador, error.intentos);
      throw error;
    }
  }

  private async anotar(operador: Operador, intentos: IntentoDeTerminacionRechazado[]): Promise<void> {
    if (intentos.length === 0) return;
    await this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      for (const { proteccionId, trabajadorId, causa, fechaDeFin } of intentos) {
        await this.dependencias.auditoria.registrar({
          recurso: RECURSO_DE_PROTECCION,
          registroId: proteccionId,
          accion: 'intento_de_terminar',
          anterior: { trabajadorId, causaDeFin: causa, fechaDeFin },
        });
      }
    });
  }
}
