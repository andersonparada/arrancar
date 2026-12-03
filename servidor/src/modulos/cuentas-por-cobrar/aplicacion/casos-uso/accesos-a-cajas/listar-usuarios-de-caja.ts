import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConsultasDeAccesosACajas, UsuarioConAcceso } from '../../puertos/puertos-de-cajas.js';
import type { DependenciasDeAccesos } from './dependencias-de-accesos.js';

interface Dependencias extends Pick<DependenciasDeAccesos, 'unidadDeTrabajo' | 'consultas'> {
  accesos: ConsultasDeAccesosACajas;
}

/** Quién tiene acceso a una caja (para su ficha). */
export class ListarUsuariosDeCaja {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  ejecutar(operador: Operador, cajaId: string): Promise<UsuarioConAcceso[]> {
    const { unidadDeTrabajo, consultas, accesos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await consultas.obtener(cajaId);
      return accesos.usuariosConAcceso(cajaId);
    });
  }
}
