import type { RelacionLiquidadaEnElEvento } from '../../../../core/contratos/planilla.contratos.js';
import { llaveDeSaldo } from '../../../dominio/provisiones/cargo-a-provisiones.js';
import { indemnizacionSeLibera } from '../../../dominio/provisiones/indemnizacion-en-la-terminacion.js';
import type { RelacionALiberar } from '../../../dominio/provisiones/liberacion.js';
import type { TipoDeProvision } from '../../../dominio/provisiones/movimiento-de-provision.js';
import type { PoliticaContable, SaldoDeProvision } from '../../puertos/puertos-de-provisiones.js';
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
