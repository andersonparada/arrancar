import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  conCambio,
  validarCambioDeCondiciones,
  type CambioDeCondiciones,
} from '../../../dominio/condiciones-de-credito.js';
import { dtoDeCondiciones, type CondicionesDeCreditoDto } from '../../dto/condiciones-de-credito.dto.js';
import type { CondicionesDeClientes } from '../../puertos/puertos-de-condiciones.js';
import type { PlazoPorOmision } from '../../puertos/puertos-de-documentos.js';
import type { GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  condiciones: CondicionesDeClientes;
  plazo: PlazoPorOmision;
  auditoria: Auditoria;
}

/**
 * Cambia los días o el límite de crédito de un cliente en la empresa activa (permiso propio, distinto de editar
 * clientes). Lo que el cambio no trae se queda como estaba; vaciar un campo guarda `null` y nunca se borra la fila. Si
 * algo cambia, audita `corregir` con las condiciones de antes y las de después, en la misma transacción.
 */
export class GuardarCondicionesDeCredito extends CasoDeUsoConFuncion<
  { clienteId: string; cambio: CambioDeCondiciones },
  CondicionesDeCreditoDto
> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /**
   * @throws RecursoNoEncontrado si el cliente no existe en la cuenta.
   * @throws CondicionesDeCreditoInvalidas si los días o el límite no valen.
   */
  protected async correr(
    operador: Operador,
    { clienteId, cambio }: { clienteId: string; cambio: CambioDeCondiciones },
  ): Promise<CondicionesDeCreditoDto> {
    const { condiciones, plazo, auditoria } = this.dependencias;
    validarCambioDeCondiciones(cambio);
    if (!(await condiciones.existeElCliente(clienteId))) throw new RecursoNoEncontrado('El cliente');
    const antes = await condiciones.de(clienteId);
    const despues = conCambio(antes, cambio);
    if (despues.diasDeCredito !== antes.diasDeCredito || despues.limiteCentavos !== antes.limiteCentavos) {
      await auditoria.registrar({
        recurso: 'cuentas-por-cobrar.condiciones-de-credito',
        registroId: clienteId,
        accion: 'corregir',
        anterior: { antes, despues },
      });
    }
    await condiciones.guardar(clienteId, cambio);
    return dtoDeCondiciones(clienteId, despues, await plazo.meses(operador));
  }
}
