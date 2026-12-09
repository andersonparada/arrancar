import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { dtoDeCondiciones, type CondicionesDeCreditoDto } from '../../dto/condiciones-de-credito.dto.js';
import type { CondicionesDeClientes } from '../../puertos/puertos-de-condiciones.js';
import type { PlazoPorOmision } from '../../puertos/puertos-de-documentos.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  condiciones: CondicionesDeClientes;
  plazo: PlazoPorOmision;
}

/** Los días y el límite de crédito que la empresa activa le da a un cliente (VU-P9: por empresa). */
export class ObtenerCondicionesDeCredito extends CasoDeUsoConFuncion<string, CondicionesDeCreditoDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si el cliente no existe en la cuenta. */
  protected async correr(operador: Operador, clienteId: string): Promise<CondicionesDeCreditoDto> {
    const { condiciones, plazo } = this.dependencias;
    if (!(await condiciones.existeElCliente(clienteId))) throw new RecursoNoEncontrado('El cliente');
    return dtoDeCondiciones(clienteId, await condiciones.de(clienteId), await plazo.meses(operador));
  }
}
