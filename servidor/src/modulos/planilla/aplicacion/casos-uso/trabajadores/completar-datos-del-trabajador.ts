import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeTrabajador } from '../../../dominio/datos-de-trabajador.js';
import type { FichaDeTrabajador, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import { cambiarFicha } from './cambiar-ficha.js';
import { fichaDe, type DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';

/** Lo que se completa de una ficha dada de alta rápido; lo ausente se deja como está. */
export type DatosPorCompletar = Partial<
  Pick<
    DatosDeTrabajador,
    | 'sexo'
    | 'fechaDeNacimiento'
    | 'estadoCivil'
    | 'hijos'
    | 'vecindadDepartamentoCodigo'
    | 'vecindadMunicipioCodigo'
    | 'numeroDeAfiliacion'
  >
>;

export class CompletarDatosDelTrabajador {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Completa lo que faltó en el alta rápida (fecha de nacimiento, sexo, municipio, número de afiliación…). Además revisa de
   * nuevo si falta el DPI en Terceros: cuando ya no falta nada, la persona sale de «datos incompletos». Queda auditado.
   * @throws TrabajadorInvalido, EdadMinima o MayoriaDeEdadRequerida si un dato no cumple.
   */
  ejecutar(
    operador: Operador,
    { trabajadorId, datos, vista }: { trabajadorId: string; datos: DatosPorCompletar; vista: VistaDelTrabajador },
  ): Promise<FichaDeTrabajador> {
    const dependencias = this.dependencias;
    return dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      await cambiarFicha(dependencias, operador, { trabajadorId, cambios: (actual) => ({ ...actual, ...datos }) });
      return fichaDe(dependencias, operador, { trabajadorId, vista });
    });
  }
}
