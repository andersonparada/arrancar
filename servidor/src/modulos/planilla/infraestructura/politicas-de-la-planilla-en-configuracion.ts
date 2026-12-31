import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { reglasDeEmbargoDe } from './embargos-en-configuracion.js';
import type {
  PoliticaDeAprobacionLeida,
  PoliticaDeCalculo,
  PoliticasDeLaPlanilla,
} from '../aplicacion/puertos/puertos-de-calculo.js';
import type { ComplementoAlMinimo } from '../dominio/calculo/entrada.js';

/** Lee de la configuración (empresa, instalación o predeterminado) las reglas con que la planilla calcula y aprueba. */
export class PoliticasDeLaPlanillaEnConfiguracion implements PoliticasDeLaPlanilla {
  async paraCalcular({ cuentaId, empresaId }: ContextoEmpresa): Promise<PoliticaDeCalculo> {
    const destino = { cuentaId, empresaId };
    const leer = <T>(clave: string) => configuracion.lector.obtener<T>(`planilla.${clave}`, destino);
    const diasPorMes = await leer<30 | 'reales'>('calculo.dias_por_mes');
    return {
      configuracion: {
        diasPorMes: diasPorMes === 'reales' ? null : diasPorMes,
        septimoDiasDeLaSemana: await leer<5 | 6>('septimo.dias_de_la_semana'),
        septimoConFalta: await leer<'proporcional' | 'se_pierde'>('septimo.falta_injustificada'),
        comisionConSueldo: await leer<boolean>('septimo.comision_con_sueldo'),
        asuetoDeComisionConSueldo: await leer<boolean>('asueto.comision_con_sueldo'),
        asuetoEnSuspensionHastaElDia: await leer<number>('suspension.asueto_hasta_el_dia'),
        permisoConGoceAcredita: await leer<boolean>('septimo.permiso_con_goce_acredita'),
        bonificacionJornadaParcial: await leer<'completa' | 'proporcional'>('bonificacion.jornada_parcial'),
        indemnizacion: await leer<'ninguna' | 'fiscal'>('provisiones.indemnizacion'),
        indemnizacionEnContratosAPlazo: await leer<boolean>('provisiones.indemnizacion_en_contratos_a_plazo'),
        cuotasOmitidas: await leer<'revelar' | 'provisionar'>('contingencia.cuotas_omitidas'),
        diasSinDpiPorAnio: await leer<number>('sin_dpi.dias_por_anio'),
        embargos: await reglasDeEmbargoDe(destino),
        complementoAlMinimo: await leer<ComplementoAlMinimo>('minimo.complemento'),
        pisoDelJornal: await leer<boolean>('minimo.piso_del_jornal'),
      },
      diasDeLaMismaSuspension: await leer<number>('suspension.dias_de_la_misma_suspension'),
    };
  }

  async paraAprobar({ cuentaId, empresaId }: ContextoEmpresa): Promise<PoliticaDeAprobacionLeida> {
    const destino = { cuentaId, empresaId };
    const leer = <T = boolean>(clave: string) => configuracion.lector.obtener<T>(`planilla.${clave}`, destino);
    return {
      mismaPersona: await leer('aprobacion.misma_persona'),
      exigirMotivoBajoMinimo: await leer('aprobacion.exigir_motivo_bajo_minimo'),
      exigirMotivoSinDocumento: await leer('aprobacion.exigir_motivo_sin_documento'),
      exigirPeriodoAbierto: await leer('aprobacion.exigir_periodo_abierto'),
      exigirMotivoDiasSinAnotar: await leer('aprobacion.exigir_motivo_dias_sin_anotar'),
      exigirMotivoSinIgss: await leer('aprobacion.exigir_motivo_sin_igss'),
      exigirMotivoPrestacionDeMas: await leer('aprobacion.exigir_motivo_prestacion_de_mas'),
      exigirMotivoDatosIncompletos: await leer('aprobacion.exigir_motivo_datos_incompletos'),
      asuetoPorVenir: await leer<PoliticaDeAprobacionLeida['asuetoPorVenir']>('aprobacion.asueto_por_venir'),
      repartoDeLaTarde: await leer<'por_horas' | 'sin_propuesta'>('asueto.reparto_de_la_tarde'),
      semanasDeFinDeSemana: await leer<number>('dias.semanas_para_avisar_fin_de_semana'),
    };
  }
}
