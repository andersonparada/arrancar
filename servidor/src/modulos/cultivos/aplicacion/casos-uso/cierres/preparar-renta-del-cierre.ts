import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ajustesDeRenta, type AjusteDeRentaPropuesto } from '../../../dominio/ajuste-de-renta-al-cerrar.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { RentaPorAjustarAlCerrar, RentaSinValorParaAjustar } from '../../../dominio/errores-de-ajuste-de-renta.js';
import { PrecioDeReferenciaSinPermiso, RentaPasaDeLaCosechaAlCerrar } from '../../../dominio/errores-de-cierres.js';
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
  return { ajustes: [], avisos: [...avisos, ...revision.avisos] };
}

function avisoDeAjuste(ajuste: AjusteDeRentaPropuesto): AvisoDeCierre {
  if (Number(ajuste.cantidad) === 0)
    return {
      codigo: 'renta_no_devengada',
      mensaje: `Renta no devengada por decisión de quien cierra (contrato ${ajuste.numeroDeContrato}, faltaban ${ajuste.cantidadPropuesta}).`,
    };
  const accion = ajuste.sentido === 'revertir' ? 'se revierte' : 'se devenga';
  return {
    codigo: 'renta_ajustada_al_cerrar',
    mensaje: `Renta del contrato ${ajuste.numeroDeContrato}: ${accion} ${ajuste.cantidad.replace('-', '')} para ajustarla a la cosecha real.`,
  };
}

/** Los contratos que faltan por devengar y que quien cierra no bajó de forma expresa (con su motivo, hasta cero). */
function sinResolver(revision: CuentasDeRentaDelCiclo, solicitud: SolicitudDeCierre) {
  const bajados = new Set(
    (solicitud.ajustesDeRenta ?? []).filter((pedido) => pedido.cantidad !== undefined).map((p) => p.contratoId),
  );
  return revision.cuentas.filter(
    (c) =>
      c.cuenta.diferenciaEnDiezmilesimas !== 0n &&
      !(c.cuenta.diferenciaEnDiezmilesimas > 0n && bajados.has(c.cuenta.contratoId)),
  );
}

/** Prepara el ajuste de la renta en porcentaje al cerrar (§5.11, regla 3), sin escribir nada. */
export class PreparadorDeRentaDelCierre {
  constructor(private readonly revisor: RevisorDeRentaDelCierre) {}

  /**
   * @throws RentaPasaDeLaCosechaAlCerrar si con `a_la_cosecha` la renta pasa de lo cosechado.
   * @throws RentaPorAjustarAlCerrar si con `exigir_manual` hay diferencia que quien cierra no resolvió (devengando o
   *   bajando la renta, hasta cero, con su motivo).
   * @throws AjusteDeRentaInvalido, RentaSinRubroParaAjustar según el ajuste.
   * @throws RentaSinValorParaAjustar, o PrecioDeReferenciaSinPermiso si quien cierra no ve costos y falta el valor.
   */
  async preparar(
    operador: Operador,
    entrada: { ciclo: Ciclo; fecha: string; solicitud: SolicitudDeCierre; verCostos: boolean },
  ): Promise<RentaDelCierre> {
    const { ciclo, fecha, solicitud, verCostos } = entrada;
    const revision = await this.revisor.revisar(operador, { ciclo, fecha });
    if (revision.topeDuro) return conTopeDuro(revision);
    const pendientes = sinResolver(revision, solicitud);
    if (revision.politica.ajusteAlCerrar === 'exigir_manual' && pendientes.length > 0)
      throw new RentaPorAjustarAlCerrar(
        pendientes.map((c) => ({ ...paraElError(c.cuenta), numero: c.numeroDeContrato })),
      );
    const ajustes = this.ajustar(revision, { solicitud, verCostos });
    return { ajustes, avisos: [...ajustes.map(avisoDeAjuste), ...revision.avisos] };
  }

  private ajustar(revision: CuentasDeRentaDelCiclo, entrada: { solicitud: SolicitudDeCierre; verCostos: boolean }) {
    try {
      return ajustesDeRenta(revision.cuentas, entrada.solicitud.ajustesDeRenta ?? []);
    } catch (error) {
      if (entrada.verCostos || !(error instanceof RentaSinValorParaAjustar)) throw error;
      const { numero } = error.detalles as { numero: number };
      throw new PrecioDeReferenciaSinPermiso(`la renta del contrato ${numero}`);
    }
  }
}
