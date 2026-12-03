import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { dtoDeCondiciones, type CondicionesDeCreditoDto } from '../../dto/condiciones-de-credito.dto.js';
import type { CondicionesDeClientes } from '../../puertos/puertos-de-condiciones.js';
import type { PlazoPorOmision } from '../../puertos/puertos-de-documentos.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  condiciones: CondicionesDeClientes;
  plazo: PlazoPorOmision;
}

/** Los días y el límite de crédito que la empresa activa le da a un cliente (VU-P9: por empresa). */
export class ObtenerCondicionesDeCredito {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado si el cliente no existe en la cuenta. */
  ejecutar(operador: Operador, clienteId: string): Promise<CondicionesDeCreditoDto> {
    const { unidadDeTrabajo, condiciones, plazo } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await condiciones.existeElCliente(clienteId))) throw new RecursoNoEncontrado('El cliente');
      return dtoDeCondiciones(clienteId, await condiciones.de(clienteId), await plazo.meses(operador));
    });
  }
}
