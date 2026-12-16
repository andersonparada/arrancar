import type { RelacionLiquidadaEnElEvento } from '../../../../core/contratos/planilla.contratos.js';
import { llaveDeSaldo, type PagoContraProvision } from '../../../dominio/provisiones/cargo-a-provisiones.js';
import { indemnizacionSeLibera } from '../../../dominio/provisiones/indemnizacion-en-la-terminacion.js';
import type { AnualPagado, RelacionALiberar } from '../../../dominio/provisiones/liberacion.js';
import type { TipoDeProvision } from '../../../dominio/provisiones/movimiento-de-provision.js';
import { esAnual } from '../../../dominio/provisiones/periodos-de-prestacion.js';
import type { PoliticaContable, SaldoDeProvision } from '../../puertos/puertos-de-provisiones.js';
import type { PeriodoCerrado } from './periodo-cerrado-de-provisiones.js';
import { filasPorLlave } from './reparto-de-provisiones.js';

const TIPOS_QUE_SIEMPRE_SE_LIBERAN: readonly TipoDeProvision[] = ['aguinaldo', 'bono_14', 'vacaciones'];

/** De cada relación liquidada, las provisiones que se liberan: la indemnización solo si su causa no da derecho a ella. */
export function relacionesALiberar(
  datos: {
    relacionesLiquidadas: readonly RelacionLiquidadaEnElEvento[];
    politica: Pick<PoliticaContable, 'indemnizacionEnTodaTerminacion'>;
  },
  contexto: { saldos: readonly SaldoDeProvision[]; cargado: ReadonlyMap<string, number> },
): RelacionALiberar[] {
  const filas = filasPorLlave(contexto.saldos);
  return datos.relacionesLiquidadas.map((relacion) => {
    const llave = llaveDeSaldo(relacion.relacionId, 'indemnizacion');
    const libera = indemnizacionSeLibera({
      causaDeFin: relacion.causaDeFin,
      tipoDeContrato: relacion.tipoDeContrato,
      formaCadena: (filas.get(llave)?.miembrosDeLaCadena ?? 1) > 1,
      laPlanillaLaPaga: (contexto.cargado.get(llave) ?? 0) > 0,
      indemnizaEnTodaTerminacion: datos.politica.indemnizacionEnTodaTerminacion,
    });
    const tipos = libera ? [...TIPOS_QUE_SIEMPRE_SE_LIBERAN, 'indemnizacion' as const] : TIPOS_QUE_SIEMPRE_SE_LIBERAN;
    return { relacionId: relacion.relacionId, tipos };
  });
}

/** Lo que paga la planilla de aguinaldo y Bono 14, por relación y tipo. */
function pagadoAhoraPorLlave(pagos: readonly PagoContraProvision[]): Map<string, PagoContraProvision> {
  const pagado = new Map<string, PagoContraProvision>();
  for (const pago of pagos) {
    const llave = llaveDeSaldo(pago.relacionId, pago.tipo);
    const previo = pagado.get(llave);
    pagado.set(llave, { ...pago, montoCentavos: (previo?.montoCentavos ?? 0) + pago.montoCentavos });
  }
  return pagado;
}

const anualDe = (
  pago: PagoContraProvision,
  datos: { periodo: PeriodoCerrado | undefined; cargadoAhoraCentavos: number },
): AnualPagado[] => {
  const { relacionId, tipo, montoCentavos } = pago;
  const { periodo, cargadoAhoraCentavos } = datos;
  if (!esAnual(tipo)) return [];
  return [
    {
      ...{ relacionId, tipo, pagadoAhoraCentavos: montoCentavos, cargadoAhoraCentavos },
      saldoDelPeriodoCentavos: periodo?.saldoCentavos ?? 0,
      calculadoDelPeriodoCentavos: periodo?.devengadoCentavos ?? 0,
      pagadoAntesCentavos: periodo?.pagadoCentavos ?? 0,
    },
  ];
};

/** Cada aguinaldo o Bono 14 que la planilla paga, con lo que Planilla sabe de su período cerrado. */
export function anualesPagados(
  pagos: readonly PagoContraProvision[],
  datos: { delPeriodo: ReadonlyMap<string, PeriodoCerrado>; cargado: ReadonlyMap<string, number> },
): AnualPagado[] {
  return [...pagadoAhoraPorLlave(pagos)].flatMap(([llave, pago]) =>
    anualDe(pago, { periodo: datos.delPeriodo.get(llave), cargadoAhoraCentavos: datos.cargado.get(llave) ?? 0 }),
  );
}
