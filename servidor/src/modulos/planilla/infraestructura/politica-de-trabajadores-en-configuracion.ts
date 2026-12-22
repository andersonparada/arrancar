import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ReglasDeTerminacion } from '../dominio/inamovilidad-al-terminar.js';
import type { PoliticaDeTrabajadores } from '../aplicacion/puertos/puertos-de-la-ficha.js';

/** Lee las políticas de la ficha de la configuración (empresa, instalación o el predeterminado). */
export class PoliticaDeTrabajadoresEnConfiguracion implements PoliticaDeTrabajadores {
  permitirSinIgss({ cuentaId, empresaId }: ContextoEmpresa): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('planilla.trabajadores.permitir_sin_igss', { cuentaId, empresaId });
  }

  modalidadTemporalPredeterminada({ cuentaId, empresaId }: ContextoEmpresa): Promise<'hecho' | 'fecha'> {
    return configuracion.lector.obtener<'hecho' | 'fecha'>('planilla.contratos.modalidad_temporal_predeterminada', {
      cuentaId,
      empresaId,
    });
  }

  diasParaPagarElFiniquito({ cuentaId, empresaId }: ContextoEmpresa): Promise<number> {
    return configuracion.lector.obtener<number>('planilla.finiquito.dias_para_pagar', { cuentaId, empresaId });
  }

  finiquitoHabilitado({ cuentaId, empresaId }: ContextoEmpresa): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('planilla.finiquito.habilitado', { cuentaId, empresaId });
  }

  async reglasDeTerminacion({ cuentaId, empresaId }: ContextoEmpresa): Promise<ReglasDeTerminacion> {
    const lector = configuracion.lector;
    const destino = { cuentaId, empresaId };
    return {
      inamovilidadSinAutorizacion: await lector.obtener('planilla.terminacion.inamovilidad_sin_autorizacion', destino),
      inamovilidadFinDePlazo: await lector.obtener('planilla.terminacion.inamovilidad_fin_de_plazo', destino),
      exigirConstanciaDeRenuncia: await lector.obtener('planilla.terminacion.exigir_constancia_de_renuncia', destino),
      exigirRatificacionDeRenuncia: await lector.obtener(
        'planilla.terminacion.exigir_ratificacion_de_renuncia',
        destino,
      ),
    };
  }

  async diasDeHuecoQueNoCortan({ cuentaId, empresaId }: ContextoEmpresa): Promise<number | null> {
    const lector = configuracion.lector;
    const destino = { cuentaId, empresaId };
    const deLaEmpresa = await lector.obtener<number | null>('planilla.antiguedad.dias_de_hueco_que_no_cortan', destino);
    const minimo = await lector.obtener<number | null>('planilla.antiguedad.dias_de_hueco_minimo', destino);
    const cifras = [deLaEmpresa, minimo].filter((dias): dias is number => dias !== null);
    return cifras.length === 0 ? null : Math.max(...cifras);
  }
}
