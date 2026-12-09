import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConsultasDeAccesosACajas, UsuarioConAcceso } from '../../puertos/puertos-de-cajas.js';
import type { DependenciasDeAccesos } from '../../apoyo/accesos-a-cajas/dependencias-de-accesos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

interface Dependencias extends Pick<DependenciasDeAccesos, 'guardia' | 'consultas'> {
  accesos: ConsultasDeAccesosACajas;
}

/** Quién tiene acceso a una caja (para su ficha). */
export class ListarUsuariosDeCaja extends CasoDeUsoConFuncion<string, UsuarioConAcceso[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  protected async correr(operador: Operador, cajaId: string): Promise<UsuarioConAcceso[]> {
    const { consultas, accesos } = this.dependencias;
    await consultas.obtener(cajaId);
    return accesos.usuariosConAcceso(cajaId);
  }
}
