import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { SeparacionDeFuncionesConfigurada } from '../../../dominio/reglas-de-reposiciones.js';
import type { FondosEnBancos } from '../../puertos/puertos-de-bancos.js';
import type { ConfiguracionDeControl } from '../../puertos/puertos-de-reposiciones.js';
import type { FormaDePagoDeLaReposicion } from './orden-de-reposicion.js';

interface Dependencias {
  configuracion: ConfiguracionDeControl;
  bancos: Pick<FondosEnBancos, 'evaluarAprobacion'>;
}

/** El pago de la reposición tal como Bancos lo evaluaría. */
interface ReposicionAEvaluar {
  pago: FormaDePagoDeLaReposicion;
  fecha: string;
  montoCentavos: number;
  beneficiario: string;
}

/**
 * Qué hace el sistema si el custodio repone su propio fondo: lo que dice `caja-chica.control.separacion_de_funciones`, salvo
 * que la reposición pida la aprobación de Bancos (diseño de aprobaciones §3.8): entonces siempre bloquea, porque el custodio
 * es quien «autoriza» y no repone lo suyo. Solo pregunta a Bancos si el custodio es quien repone y la variable avisa.
 */
export async function separacionDeLaReposicion(
  { configuracion, bancos }: Dependencias,
  operador: Operador,
  { elCustodioRepone, reposicion }: { elCustodioRepone: boolean; reposicion: ReposicionAEvaluar },
): Promise<SeparacionDeFuncionesConfigurada> {
  const configurada = await configuracion.separacionDeFunciones(operador);
  if (!elCustodioRepone || configurada === 'bloquear') return configurada;
  const { pago, fecha, montoCentavos, beneficiario } = reposicion;
  const cuenta = pago.forma === 'nota_de_debito' ? { cuentaBancariaId: pago.cuentaBancariaId } : {};
  const { aplica } = await bancos.evaluarAprobacion(operador, {
    ...cuenta,
    tipo: pago.forma,
    fecha,
    montoCentavos,
    beneficiario,
  });
  return aplica ? 'bloquear' : configurada;
}
