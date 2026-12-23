import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ajustesDeRenta, type AjusteDeRentaPropuesto } from '../../../dominio/ajuste-de-renta-al-cerrar.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  RentaPorAjustarAlCerrar,
  RentaSinValorParaAjustar,
  type RentaPorResolver,
} from '../../../dominio/errores-de-ajuste-de-renta.js';
import { PrecioDeReferenciaSinPermiso, RentaPasaDeLaCosechaAlCerrar } from '../../../dominio/errores-de-cierres.js';
import { precioPropuestoDeRenta, type CosechaParaPrecio } from '../../../dominio/precio-propuesto-de-renta.js';
import type { AvisoDeCierre, SolicitudDeCierre } from '../../dto/cierre.dto.js';
import { avisosDeAjustes, avisosDeLosContratos, rentasPorResolver } from './avisos-de-la-renta-del-cierre.js';
import type { CuentasDeRentaDelCiclo, RevisorDeRentaDelCierre } from './revisor-de-renta-del-cierre.js';

/** La renta en porcentaje del ciclo contra la cosecha real: sus devengos de ajuste y sus avisos. */
export interface RentaDelCierre {
  ajustes: AjusteDeRentaPropuesto[];
  /** Los contratos cuyo producto hay que confirmar o no se permite: el cierre los rechaza. */
  porResolver: RentaPorResolver[];
  avisos: AvisoDeCierre[];
  /** Los días desde el último devengo que lo hacen antiguo (`cultivos.renta_en_especie.dias_para_devengo_antiguo`). */
  diasParaDevengoAntiguo: number;
}

/** La renta del cierre que no lleva ajustes: nada que resolver. */
const SIN_AJUSTES = { ajustes: [], porResolver: [] };

/** Con `a_la_cosecha` la renta ya no pasa del tope y lo que falta solo se avisa; el exceso rechaza el cierre. */
function conTopeDuro(revision: CuentasDeRentaDelCiclo): RentaDelCierre {
  const exceso = revision.excesos[0];
  if (exceso) throw new RentaPasaDeLaCosechaAlCerrar(exceso);
  return {
    ...SIN_AJUSTES,
    avisos: [...avisosDeLosContratos(revision, []), ...revision.avisos],
    diasParaDevengoAntiguo: revision.politica.diasParaDevengoAntiguo,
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

export interface EntradaDeRenta {
  ciclo: Ciclo;
  fecha: string;
  solicitud: SolicitudDeCierre;
  verCostos: boolean;
  /** Solo al cerrar se toman los candados de las rentas de los contratos; la propuesta no. */
  alCerrar: boolean;
  /** Las cosechas del ciclo, para proponer el precio en finca más reciente. */
  cosechas: readonly CosechaParaPrecio[];
}

/**
 * Cada cuenta con el precio que se propone para lo que falta: es el que se registra si quien cierra no anota otro, vea o
 * no los costos.
 */
function conPrecioSugerido(
  revision: CuentasDeRentaDelCiclo,
  { fecha, cosechas }: Pick<EntradaDeRenta, 'fecha' | 'cosechas'>,
): CuentasDeRentaDelCiclo {
  const cierre = { fecha, dias: revision.politica.diasParaDevengoAntiguo };
  const cuentas = revision.cuentas.map((cuenta) => ({
    ...cuenta,
    precioSugerido: precioPropuestoDeRenta(cosechas, { ...cuenta, cierre }),
  }));
  return { ...revision, cuentas };
}

/** Lo que falta de renta lleva a la pantalla el precio propuesto; quien no ve costos no recibe precios. */
function conPrecioPropuesto(
  ajustes: readonly AjusteDeRentaPropuesto[],
  revision: CuentasDeRentaDelCiclo,
  verCostos: boolean,
): AjusteDeRentaPropuesto[] {
  return ajustes.map((ajuste) => {
    const cuenta = revision.cuentas.find((c) => c.cuenta.contratoId === ajuste.contratoId);
    if (!verCostos || !cuenta || ajuste.sentido === 'revertir') return ajuste;
    return { ...ajuste, precioPropuesto: cuenta.precioSugerido ?? null };
  });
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
  async preparar(operador: Operador, entrada: EntradaDeRenta): Promise<RentaDelCierre> {
    const { ciclo, fecha, solicitud, verCostos, alCerrar } = entrada;
    const revisado = await this.revisor.revisar(operador, { ciclo, fecha, alCerrar });
    const revision = conPrecioSugerido(revisado, entrada);
    if (revision.topeDuro) return conTopeDuro(revision);
    const pendientes = sinResolver(revision, solicitud);
    if (revision.politica.ajusteAlCerrar === 'exigir_manual' && pendientes.length > 0)
      throw new RentaPorAjustarAlCerrar(pendientes.map((c) => ({ ...c.cuenta, numero: c.numeroDeContrato })));
    const ajustes = conPrecioPropuesto(this.ajustar(revision, { solicitud, verCostos }), revision, verCostos);
    const avisos = [...avisosDeAjustes(revision, ajustes), ...avisosDeLosContratos(revision, ajustes, solicitud)];
    return {
      ...{ ajustes, porResolver: rentasPorResolver(revision, ajustes) },
      avisos: [...avisos, ...revision.avisos],
      diasParaDevengoAntiguo: revision.politica.diasParaDevengoAntiguo,
    };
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
