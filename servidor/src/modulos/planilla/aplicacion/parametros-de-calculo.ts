import type { ConfiguracionDeCalculo, ParametrosDeCalculo } from '../dominio/calculo/entrada.js';
import { ParametroSinVigencia, ProvisionDeIndemnizacionSinCifra } from '../dominio/errores.js';
import type { LectorDeCifras } from './lector-de-cifras.js';

type Cifras = Pick<LectorDeCifras, 'parametro'>;

/** La cifra de la indemnización solo se pide si la empresa la provisiona (§22.12). */
async function cifraDeIndemnizacion(cifras: Cifras, fecha: string): Promise<string> {
  try {
    return (await cifras.parametro('provision_indemnizacion_fiscal_pct', fecha)).valor;
  } catch (error) {
    if (error instanceof ParametroSinVigencia) throw new ProvisionDeIndemnizacionSinCifra(fecha);
    throw error;
  }
}

/** Las cifras de la ley (IGSS, recargos, topes de embargo…) vigentes a la fecha de devengo de la planilla. */
export async function parametrosDeCalculo(
  cifras: Cifras,
  datos: { planilla: { fechaDeDevengo: string }; configuracion: ConfiguracionDeCalculo },
): Promise<ParametrosDeCalculo> {
  const { planilla, configuracion } = datos;
  const valor = async (clave: Parameters<Cifras['parametro']>[0]) =>
    (await cifras.parametro(clave, planilla.fechaDeDevengo)).valor;
  return {
    bonificacionIncentivoMensual: await valor('bonificacion_incentivo_mensual'),
    igssLaboralPct: await valor('igss_laboral_pct'),
    igssPatronalPct: await valor('igss_patronal_pct'),
    irtraPct: await valor('irtra_pct'),
    intecapPct: await valor('intecap_pct'),
    recargoHoraExtraPct: await valor('recargo_hora_extra_pct'),
    embargoAlimentosMaxPct: await valor('embargo_alimentos_max_pct'),
    embargoComunMaxPct: await valor('embargo_comun_max_pct'),
    embargoAdicionalConAlimentosPct: await valor('embargo_adicional_con_alimentos_pct'),
    embargoTotalMaxConAlimentosPct: await valor('embargo_total_max_con_alimentos_pct'),
    provisionIndemnizacionFiscalPct:
      configuracion.indemnizacion === 'fiscal' ? await cifraDeIndemnizacion(cifras, planilla.fechaDeDevengo) : '0',
  };
}
