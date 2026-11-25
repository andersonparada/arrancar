import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CuotaDeRentaDto, SolicitudDeMarcaDeCuota } from '../../dto/cuota.dto.js';
import { anunciarCuota, cuotaExistente, type DependenciasDeCuotas } from './dependencias-de-cuotas.js';

interface MarcaDeCuota {
  cuotaId: string;
  solicitud: SolicitudDeMarcaDeCuota;
}

export class MarcarCuota {
  constructor(private readonly dependencias: DependenciasDeCuotas) {}

  /**
   * Marca la cuota como documentada: ya llegó la factura o se cobró (la referencia es solo un texto). Parcelas no crea
   * documentos ni deudas; es un recordatorio.
   * @throws RecursoNoEncontrado si no existe o el operador no la ve.
   * @throws CuotaNoPendiente si ya está documentada u omitida.
   * @throws DatoInvalido si la referencia pasa de 150 caracteres.
   */
  ejecutar(operador: Operador, { cuotaId, solicitud }: MarcaDeCuota): Promise<CuotaDeRentaDto> {
    const { unidadDeTrabajo, cuotas, consultasDeCuotas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const cuota = await cuotaExistente(cuotas, cuotaId);
      cuota.marcar({ referencia: solicitud.referencia, usuarioId: operador.usuarioId, cuando: new Date() });
      await cuotas.guardar(cuota);
      await anunciarCuota(this.dependencias, { operador, cuota });
      return consultasDeCuotas.obtener(cuotaId);
    });
  }
}
