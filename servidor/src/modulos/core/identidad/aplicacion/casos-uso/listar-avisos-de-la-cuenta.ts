import type { Operador } from '../../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../compartido/aplicacion/unidad-de-trabajo.js';
import type { AvisosPendientesDto } from '../dto/aviso.dto.js';
import type { AvisosDeLaCuenta, PersonasDeLaCuenta } from '../puertos/avisos-de-la-cuenta.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  avisos: AvisosDeLaCuenta;
  personas: PersonasDeLaCuenta;
}

/**
 * Los avisos a la vista del usuario en la cuenta activa (los que no dio por entendidos y los recientes aunque sí), con
 * las personas que debe revisar mientras tenga alguno sin marcar.
 */
export class ListarAvisosDeLaCuenta {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<AvisosPendientesDto> {
    const { unidadDeTrabajo, avisos, personas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pendientes = await avisos.pendientesDe(operador.cuentaId, operador.usuarioId);
      const sinMarcar = pendientes.some((aviso) => !aviso.entendidoEn);
      const puedeVerlas = sinMarcar && (await avisos.conAccesoTotal(operador.cuentaId)).includes(operador.usuarioId);
      return {
        avisos: pendientes,
        personas: puedeVerlas ? await personas.de(operador) : null,
        hayOtrosUsuarios: sinMarcar && (await avisos.hayOtrosUsuarios(operador.cuentaId, operador.usuarioId)),
      };
    });
  }
}
