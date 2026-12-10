import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DatosDeTrabajador } from '../../../dominio/datos-de-trabajador.js';
import type { DatosEscritosDeTrabajador, FichaDeTrabajador, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import { exigirCuentaAusente } from '../../proyector-de-trabajadores.js';
import { cambiarFicha } from './cambiar-ficha.js';
import { fichaDe, type DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';

/**
 * Lo que escribe una edición: la ficha sin la afiliación al IGSS, que solo cambia con `CambiarAfiliacion`. Si no viene
 * `esMadre`, la marca no se toca.
 */
export type DatosEditables = Omit<
  DatosEscritosDeTrabajador,
  'afiliadoIgss' | 'numeroDeAfiliacion' | 'motivoSinIgss' | 'esMadre'
> & { esMadre?: boolean };

interface EdicionDeTrabajador {
  trabajadorId: string;
  solicitud: DatosEditables;
  vista: VistaDelTrabajador;
}

/** Lo que queda de la ficha: lo escrito, con la afiliación, la persona, la localidad y el grupo de hoy y la cuenta de hoy si no se tocó. */
export function datosEditados(actual: DatosDeTrabajador, solicitud: DatosEditables): DatosDeTrabajador {
  return {
    ...solicitud,
    esMadre: solicitud.esMadre ?? actual.esMadre,
    afiliadoIgss: actual.afiliadoIgss,
    numeroDeAfiliacion: actual.numeroDeAfiliacion,
    motivoSinIgss: actual.motivoSinIgss,
    terceroId: actual.terceroId,
    localidadId: actual.localidadId,
    grupoDePagoId: actual.grupoDePagoId,
    cuenta: solicitud.cuenta === undefined ? actual.cuenta : solicitud.cuenta,
  };
}

export class EditarTrabajador {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Cambia la ficha (no la persona, la localidad ni el grupo, que siguen a la condición vigente). Cambiar la cuenta
   * bancaria exige `trabajadores.cuenta-bancaria` y deja quién y cuándo. Queda auditado con el antes y el después.
   * @throws AccesoDenegado si pide cambiar la cuenta sin el permiso.
   * @throws TrabajadorInvalido, MayoriaDeEdadRequerida, MotivoSinIgssRequerido o CuentaSinDpi si un dato no cumple.
   */
  ejecutar(operador: Operador, { trabajadorId, solicitud, vista }: EdicionDeTrabajador): Promise<FichaDeTrabajador> {
    exigirCuentaAusente(solicitud.cuenta, vista);
    const dependencias = this.dependencias;
    return dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      await cambiarFicha(dependencias, operador, {
        trabajadorId,
        cambios: (actual) => datosEditados(actual, solicitud),
      });
      return fichaDe(dependencias, operador, { trabajadorId, vista });
    });
  }
}
