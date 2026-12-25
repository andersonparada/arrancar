import { configuracion } from '../../core/configuracion/contexto.js';
import type {
  LectorDeReglasDelEstimado,
  LectorDeReservaDeIndemnizacion,
  ReglasDelEstimado,
} from '../aplicacion/puertos/puertos-del-estimado.js';
import type { ComplementoAlMinimo } from '../dominio/calculo/entrada.js';

/** Las mismas variables con que la planilla calcula los complementos y el séptimo. */
export class ReglasDelEstimadoEnConfiguracion implements LectorDeReglasDelEstimado {
  async reglas({ cuentaId, empresaId }: { cuentaId: string; empresaId: string }): Promise<ReglasDelEstimado> {
    const leer = <T>(clave: string) => configuracion.lector.obtener<T>(`planilla.${clave}`, { cuentaId, empresaId });
    return {
      complemento: await leer<ComplementoAlMinimo>('minimo.complemento'),
      pisoDelJornal: await leer<boolean>('minimo.piso_del_jornal'),
      divisorDelSeptimo: Number(await leer<5 | 6 | '5' | '6'>('septimo.dias_de_la_semana')),
    };
  }
}

export class ReservaDeIndemnizacionEnConfiguracion implements LectorDeReservaDeIndemnizacion {
  async lleva({ cuentaId, empresaId }: { cuentaId: string; empresaId: string }): Promise<boolean> {
    const politica = await configuracion.lector.obtener<string>('planilla.provisiones.indemnizacion', {
      cuentaId,
      empresaId,
    });
    return politica === 'fiscal';
  }
}
