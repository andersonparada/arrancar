/**
 * Lo que de una planilla aprobada es mano de obra de Cultivos, por tarjeta del día (`diseno-dia-de-la-cuadrilla.md`
 * §13): lo mismo, centavo a centavo, que Contabilidad carga a «Mano de obra por asignar», para que Cultivos lo descargue.
 */
import type { CostoDeTarjeta } from '../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import type { LiberacionEnElEvento, PoliticasContablesEnElEvento } from '../../core/contratos/planilla.contratos.js';
import { LaboresDeLaPlanillaFueraDeAlcance } from './errores-de-planilla.js';
import type { LineaParaElEvento } from './eventos-de-planilla.js';
import type { Naturaleza } from './naturalezas.js';
import type { CargoDeLinea } from './provisiones/cargo-a-provisiones.js';

export interface LoAsentado {
  /** Por posición de la línea en las filas: solo las que cancelan una provisión. */
  cargos: ReadonlyMap<number, CargoDeLinea>;
  politicas: PoliticasContablesEnElEvento;
  liberaciones: readonly LiberacionEnElEvento[];
}

/** No son costo: el reintegro y la condonación mueven su rol de origen, y la cuota asumida no es deducible. */
const FUERA_DEL_COSTO: ReadonlySet<Naturaleza> = new Set([
  'reintegro_de_descuento',
  'condonacion_aplicada',
  'igss_laboral_asumida',
]);

const esDeCultivos = (de: { destino: string; moduloDeRubro?: string | null }): boolean =>
  de.destino === 'produccion' && de.moduloDeRubro === 'cultivos';

type Criterio = { cargo: CargoDeLinea | undefined; politicas: PoliticasContablesEnElEvento };

const seAsientaLaProvision = ({ naturaleza }: LineaParaElEvento, { politicas }: Criterio): boolean =>
  naturaleza !== 'provision_cuotas_omitidas' && politicas.registraProvisiones;

/** De un ingreso, lo que no canceló una provisión; la ventaja económica, solo si se asienta. */
function delIngreso(fila: LineaParaElEvento, { cargo, politicas }: Criterio): number {
  if (fila.naturaleza === 'ventaja_economica' && !politicas.asientaVentajaEconomica) return 0;
  const conProvision = !!cargo && (cargo.contraProvisionCentavos !== 0 || cargo.excesoCentavos !== 0);
  return conProvision ? cargo.excesoCentavos : fila.monto;
}

/** Lo de una línea que va al costo, y si es carga (aporte patronal o provisión) o salario. */
function alCosto(fila: LineaParaElEvento, criterio: Criterio): { monto: number; esCarga: boolean } {
  if (FUERA_DEL_COSTO.has(fila.naturaleza) || fila.tipo === 'descuento') return { monto: 0, esCarga: false };
  if (fila.tipo === 'aporte_patronal') return { monto: fila.monto, esCarga: true };
  if (fila.tipo !== 'provision') return { monto: delIngreso(fila, criterio), esCarga: false };
  return { monto: seAsientaLaProvision(fila, criterio) ? fila.monto : 0, esCarga: true };
}

function tarjetaDe(tarjetas: Map<string, CostoDeTarjeta>, fila: LineaParaElEvento): CostoDeTarjeta {
  const { id, fecha, comun } = fila.tarjeta!;
  const actual = tarjetas.get(id) ?? {
    laborDelDiaId: id,
    localidadId: fila.localidadId,
    fechaDelTrabajo: fecha,
    comun,
    salarialCentavos: 0,
    cargasCentavos: 0,
    sinIgssCentavos: 0,
    liberacionesCentavos: 0,
  };
  tarjetas.set(id, actual);
  return actual;
}

/** Lo liberado que Contabilidad acredita a la transitoria: resta de la tarjeta de donde salió la provisión. */
function restarLiberaciones(
  tarjetas: Map<string, CostoDeTarjeta>,
  filas: readonly LineaParaElEvento[],
  { liberaciones, politicas }: LoAsentado,
): void {
  if (politicas.liberacionEnProduccion !== 'por_asignar') return;
  for (const liberacion of liberaciones.filter(esDeCultivos)) {
    const fila = filas.find(({ tarjeta }) => tarjeta && tarjeta.id === liberacion.tarjetaId);
    if (fila) tarjetaDe(tarjetas, fila).liberacionesCentavos += liberacion.montoCentavos;
  }
}

/**
 * Una parte con tarjeta que no se ve (la finca donde se trabajó queda fuera del alcance) se perdería: la siembra no
 * recibiría su costo y la transitoria quedaría con saldo.
 * @throws LaboresDeLaPlanillaFueraDeAlcance
 */
function exigirTarjetaVisible({ deLaPersona, tarjeta }: LineaParaElEvento): void {
  if (!deLaPersona && !tarjeta) throw new LaboresDeLaPlanillaFueraDeAlcance();
}

export function costoPorTarjeta(filas: readonly LineaParaElEvento[], asentado: LoAsentado): CostoDeTarjeta[] {
  const tarjetas = new Map<string, CostoDeTarjeta>();
  filas.forEach((fila, posicion) => {
    if (fila.monto <= 0 || !esDeCultivos(fila)) return;
    exigirTarjetaVisible(fila);
    if (!fila.tarjeta) return;
    const costo = alCosto(fila, { cargo: asentado.cargos.get(posicion), politicas: asentado.politicas });
    if (costo.monto === 0) return;
    const tarjeta = tarjetaDe(tarjetas, fila);
    if (costo.esCarga) tarjeta.cargasCentavos += costo.monto;
    else tarjeta.salarialCentavos += costo.monto;
    if (!fila.cotizaIgss) tarjeta.sinIgssCentavos += costo.monto;
  });
  restarLiberaciones(tarjetas, filas, asentado);
  return [...tarjetas.values()];
}
