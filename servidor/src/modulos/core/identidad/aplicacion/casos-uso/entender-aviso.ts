import { AccesoDenegado, RecursoNoEncontrado } from '../../../compartido/aplicacion/errores.js';
import type { Operador } from '../../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../compartido/aplicacion/unidad-de-trabajo.js';
import type { AvisosDeLaCuenta } from '../puertos/avisos-de-la-cuenta.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  avisos: Pick<AvisosDeLaCuenta, 'entender'>;
}

/** «Entendido»: cada persona, el suyo. Soporte no oculta ni marca avisos. */
export class EntenderAviso {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws AccesoDenegado si es soporte; RecursoNoEncontrado si el aviso no es suyo. */
  async ejecutar(operador: Operador, avisoId: string): Promise<void> {
    if (operador.esSuperacceso) throw new AccesoDenegado('Cada persona marca sus propios avisos.');
    const { unidadDeTrabajo, avisos } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await avisos.entender(avisoId, operador.usuarioId))) throw new RecursoNoEncontrado('El aviso');
    });
  }
}
