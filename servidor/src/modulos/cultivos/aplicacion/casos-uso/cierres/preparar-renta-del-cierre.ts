import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ajustesDeRenta, type AjusteDeRentaPropuesto } from '../../../dominio/ajuste-de-renta-al-cerrar.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { RentaPorAjustarAlCerrar } from '../../../dominio/errores-de-ajuste-de-renta.js';
import { RentaPasaDeLaCosechaAlCerrar } from '../../../dominio/errores-de-cierres.js';
import type { AvisoDeCierre, SolicitudDeCierre } from '../../dto/cierre.dto.js';
import {
  paraElError,
  type CuentasDeRentaDelCiclo,
  type RevisorDeRentaDelCierre,
} from './revisor-de-renta-del-cierre.js';

/** La renta en porcentaje del ciclo contra la cosecha real: sus devengos de ajuste y sus avisos. */
export interface RentaDelCierre {
  ajustes: AjusteDeRentaPropuesto[];
  avisos: AvisoDeCierre[];
}

/** Con `a_la_cosecha` la renta ya no pasa del tope y lo que falta solo se avisa; el exceso rechaza el cierre. */
function conTopeDuro(revision: CuentasDeRentaDelCiclo): RentaDelCierre {
  const exceso = revision.excesos[0];
  if (exceso) throw new RentaPasaDeLaCosechaAlCerrar(paraElError(exceso));
  const avisos = revision.faltantes.map((faltante): AvisoDeCierre => ({
    codigo: 'renta_por_debajo_de_la_cosecha',
    mensaje: `La renta en especie devengada (${faltante.devengado}) es menor que el ${faltante.porcentaje} % de la cosecha (${faltante.tope}): revise si falta devengar.`,
  }));
  return { ajustes: [], avisos };
}

function avisoDeAjuste(ajuste: AjusteDeRentaPropuesto): AvisoDeCierre {
  const accion = ajuste.sentido === 'revertir' ? 'se revierte' : 'se devenga';
  return {
    codigo: 'renta_ajustada_al_cerrar',
    mensaje: `Renta del contrato ${ajuste.numeroDeContrato}: ${accion} ${ajuste.cantidad.replace('-', '')} para ajustarla a la cosecha real.`,
  };
}

/** Prepara el ajuste de la renta en porcentaje al cerrar (§5.11, regla 3), sin escribir nada. */
export class PreparadorDeRentaDelCierre {
  constructor(private readonly revisor: RevisorDeRentaDelCierre) {}

  /**
   * @throws RentaPasaDeLaCosechaAlCerrar si con `a_la_cosecha` la renta pasa de lo cosechado.
   * @throws RentaPorAjustarAlCerrar si con `exigir_manual` hay diferencia.
   * @throws AjusteDeRentaInvalido, RentaSinValorParaAjustar, RentaSinRubroParaAjustar según el ajuste.
   */
  async preparar(
    operador: Operador,
    entrada: { ciclo: Ciclo; fecha: string; solicitud: SolicitudDeCierre },
  ): Promise<RentaDelCierre> {
    const { ciclo, fecha, solicitud } = entrada;
    const revision = await this.revisor.revisar(operador, { ciclo, fecha });
    if (revision.topeDuro) return conTopeDuro(revision);
    const conDiferencia = revision.cuentas.filter((c) => c.cuenta.diferenciaEnDiezmilesimas !== 0n);
    if (revision.politica.ajusteAlCerrar === 'exigir_manual' && conDiferencia.length > 0)
      throw new RentaPorAjustarAlCerrar(
        conDiferencia.map((c) => ({ ...paraElError(c.cuenta), numero: c.numeroDeContrato })),
      );
    const ajustes = ajustesDeRenta(revision.cuentas, solicitud.ajustesDeRenta ?? []);
    return { ajustes, avisos: ajustes.map(avisoDeAjuste) };
  }
}
