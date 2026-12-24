import type { Operador } from '../../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../compartido/aplicacion/unidad-de-trabajo.js';
import type { AvisosPendientesDto } from '../dto/aviso.dto.js';
import type { AvisosDeLaCuenta, PersonasDeLaCuenta } from '../puertos/avisos-de-la-cuenta.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  avisos: AvisosDeLaCuenta;
  personas: PersonasDeLaCuenta;
}

/** Los avisos que el usuario aún no dio por entendidos en la cuenta activa, con las personas que debe revisar. */
export class ListarAvisosDeLaCuenta {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<AvisosPendientesDto> {
    const { unidadDeTrabajo, avisos, personas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const pendientes = await avisos.pendientesDe(operador.cuentaId, operador.usuarioId);
      const puedeVerlas =
        pendientes.length > 0 && (await avisos.conAccesoTotal(operador.cuentaId)).includes(operador.usuarioId);
      return { avisos: pendientes, personas: puedeVerlas ? await personas.de(operador) : null };
    });
  }
}
