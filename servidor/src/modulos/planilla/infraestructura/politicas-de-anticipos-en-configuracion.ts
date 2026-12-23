import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticasDeAnticipos } from '../aplicacion/puertos/puertos-de-descuentos.js';

/** Lee de la configuración (empresa, instalación o predeterminado) cómo se separan las funciones de los anticipos y en cuántas planillas se descuentan. */
export class PoliticasDeAnticiposEnConfiguracion implements PoliticasDeAnticipos {
  separacionDeFunciones({ cuentaId, empresaId }: Operador): Promise<'bloquear' | 'avisar'> {
    return configuracion.lector.obtener('planilla.anticipos.separacion_de_funciones', { cuentaId, empresaId });
  }

  anularAbonoDeDescuentoCubierto({ cuentaId, empresaId }: Operador): Promise<'reabrir' | 'rechazar'> {
    return configuracion.lector.obtener('planilla.anticipos.anular_abono_de_descuento_cubierto', {
      cuentaId,
      empresaId,
    });
  }

  tratamientoDeCondonacion(
    { cuentaId, empresaId }: Operador,
    esPorDanos: boolean,
  ): Promise<'ingreso_afecto_en_planilla' | 'solo_avisar'> {
    const clave = esPorDanos
      ? 'planilla.anticipos.tratamiento_de_condonacion_de_danos'
      : 'planilla.anticipos.tratamiento_de_condonacion';
    return configuracion.lector.obtener(clave, { cuentaId, empresaId });
  }

  formaDeReintegro({ cuentaId, empresaId }: Operador): Promise<'en_planilla' | 'por_bancos'> {
    return configuracion.lector.obtener('planilla.descuentos.forma_de_reintegro', { cuentaId, empresaId });
  }

  aumentoDeDeuda({ cuentaId, empresaId }: Operador): Promise<'avisar' | 'exigir_constancia'> {
    return configuracion.lector.obtener('planilla.descuentos.aumento_de_deuda', { cuentaId, empresaId });
  }

  diasDeInicioLejano({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener('planilla.descuentos.dias_aviso_inicio_lejano', { cuentaId, empresaId });
  }

  valesDelPeriodo({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener('planilla.anticipos.vales_del_periodo', { cuentaId, empresaId });
  }

  periodosMinimos({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener('planilla.anticipos.periodos_minimos', { cuentaId, empresaId });
  }

  diasPorPagarParaAvisar({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('planilla.anticipos.dias_por_pagar_para_avisar', {
      cuentaId,
      empresaId,
    });
  }
}
