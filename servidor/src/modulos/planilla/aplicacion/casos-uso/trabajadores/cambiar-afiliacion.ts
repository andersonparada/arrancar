import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { TrabajadorInvalido } from '../../../dominio/errores-de-trabajador.js';
import type { FichaDeTrabajador, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import { cambiarFicha } from './cambiar-ficha.js';
import { fichaDe, type DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';

/** La afiliación al IGSS: afiliado (con su número, o sin él si está en trámite) o el motivo por el que no lo está. */
export interface Afiliacion {
  afiliadoIgss: boolean;
  numeroDeAfiliacion: string | null;
  motivoSinIgss: string | null;
}

interface CambioDeAfiliacion {
  trabajadorId: string;
  afiliacion: Afiliacion;
  /** Por qué se cambia: queda en la auditoría. */
  motivo: string;
  vista: VistaDelTrabajador;
}

export class CambiarAfiliacion {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Cambia la afiliación al IGSS de la persona. Es un cambio que decide qué se retiene y qué se cotiza, así que lleva su
   * motivo y queda en la auditoría permanente con el antes y el después.
   * @throws TrabajadorInvalido si falta el motivo del cambio.
   * @throws MotivoSinIgssRequerido o SinIgssNoPermitido si la afiliación no cumple las reglas.
   */
  ejecutar(
    operador: Operador,
    { trabajadorId, afiliacion, motivo, vista }: CambioDeAfiliacion,
  ): Promise<FichaDeTrabajador> {
    if (motivo.trim().length < 10) throw new TrabajadorInvalido('Escriba el motivo del cambio (al menos 10 letras).');
    const dependencias = this.dependencias;
    return dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      await cambiarFicha(dependencias, operador, {
        trabajadorId,
        cambios: (actual) => ({ ...actual, ...afiliacion }),
        motivo: motivo.trim(),
      });
      return fichaDe(dependencias, operador, { trabajadorId, vista });
    });
  }
}
