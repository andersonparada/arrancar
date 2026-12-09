import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FichaDeTrabajador, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import {
  condicionExistente,
  fichaDe,
  trabajadorDeLaCondicion,
  type DependenciasDeTrabajadores,
} from '../trabajadores/dependencias-de-trabajadores.js';

interface Registro {
  condicionId: string;
  fechaDeEnvioADgt: string | null;
  vista: VistaDelTrabajador;
}

export class RegistrarEnvioDeCondicionADgt {
  constructor(private readonly dependencias: DependenciasDeTrabajadores) {}

  /**
   * Anota cuándo se envió a la DGT la modificación que trae una condición a un contrato escrito (CT art. 28). Sirve
   * también con recibos: es lo único que la base permite cambiar en una condición que ya los tiene.
   * @throws RecursoNoEncontrado si la condición no existe o no se ve.
   * @throws TrabajadorInvalido si la fecha es anterior a la vigencia de la condición.
   */
  ejecutar(operador: Operador, { condicionId, fechaDeEnvioADgt, vista }: Registro): Promise<FichaDeTrabajador> {
    const { unidadDeTrabajo, condiciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const condicion = await condicionExistente(condiciones, condicionId);
      const trabajador = await trabajadorDeLaCondicion(this.dependencias, condicion);
      condicion.registrarEnvioADgt(fechaDeEnvioADgt);
      await condiciones.guardarEnvioADgt(condicion);
      return fichaDe(this.dependencias, operador, { trabajadorId: trabajador.id.valor, vista });
    });
  }
}
