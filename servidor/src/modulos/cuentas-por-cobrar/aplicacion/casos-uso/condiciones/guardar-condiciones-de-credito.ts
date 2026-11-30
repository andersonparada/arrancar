import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import {
  conCambio,
  validarCambioDeCondiciones,
  type CambioDeCondiciones,
} from '../../../dominio/condiciones-de-credito.js';
import { dtoDeCondiciones, type CondicionesDeCreditoDto } from '../../dto/condiciones-de-credito.dto.js';
import type { CondicionesDeClientes } from '../../puertos/puertos-de-condiciones.js';
import type { PlazoPorOmision } from '../../puertos/puertos-de-documentos.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  condiciones: CondicionesDeClientes;
  plazo: PlazoPorOmision;
  auditoria: Auditoria;
}

/**
 * Cambia los días o el límite de crédito de un cliente en la empresa activa (permiso propio, distinto de editar
 * clientes). Lo que el cambio no trae se queda como estaba; vaciar un campo guarda `null` y nunca se borra la fila. Si
 * algo cambia, audita `corregir` con las condiciones de antes y las de después, en la misma transacción.
 */
export class GuardarCondicionesDeCredito {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws RecursoNoEncontrado si el cliente no existe en la cuenta.
   * @throws CondicionesDeCreditoInvalidas si los días o el límite no valen.
   */
  ejecutar(operador: Operador, clienteId: string, cambio: CambioDeCondiciones): Promise<CondicionesDeCreditoDto> {
    const { unidadDeTrabajo, condiciones, plazo, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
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
    });
  }
}
