import type { LineaDeSaldoDeAuxiliar } from '../../../../core/contratos/contabilidad.contratos.js';
import { montoLegible } from '../../../../core/compartido/dominio/monto-legible.js';
import type {
  BajasConDepreciacion,
  CargaInicialDeUnaClase,
  CostosPosteriores,
} from '../../puertos/consultas-para-contabilidad.js';

const claveDe = (rol: string, llave: string | null) => `${rol}|${llave ?? ''}`;

/** Lo cargado por rol y clase, con el signo contable de cada cuenta. */
function cargaPorCuenta(cargadas: readonly CargaInicialDeUnaClase[]): Map<string, number> {
  const porCuenta = new Map<string, number>();
  const sumar = (clave: string, centavos: number) => porCuenta.set(clave, (porCuenta.get(clave) ?? 0) + centavos);
  for (const { claseId, enConstruccion, costoCentavos, acumuladaContableCentavos } of cargadas) {
    const costo = enConstruccion ? claveDe('construcciones_en_curso', null) : claveDe('activo_fijo', claseId);
    sumar(costo, costoCentavos);
    sumar(claveDe('depreciacion_acumulada', claseId), -acumuladaContableCentavos);
  }
  return porCuenta;
}

/**
 * Las líneas de la apertura: el auxiliar al corte (las mismas de la cuadratura) y cuánto de cada cuenta vino de la carga
 * inicial. Se omite la cuenta sin saldo ni carga; la que se cargó y quedó en cero se envía para mostrarla.
 */
export function lineasDeApertura(
  alCorte: readonly LineaDeSaldoDeAuxiliar[],
  cargadas: readonly CargaInicialDeUnaClase[],
): LineaDeSaldoDeAuxiliar[] {
  const carga = cargaPorCuenta(cargadas);
  return alCorte
    .map((linea) => ({ ...linea, cargaInicialCentavos: carga.get(claveDe(linea.rol, linea.llave)) ?? 0 }))
    .filter((linea) => linea.montoCentavos !== 0 || linea.cargaInicialCentavos !== 0);
}

/** `aaaa-mm-01` como `mm/aaaa`. */
const comoMes = (periodo: string) => `${periodo.slice(5, 7)}/${periodo.slice(0, 4)}`;

export const avisoDeDepreciacionSinCerrar = (periodo: string) =>
  `La depreciación de ${comoMes(periodo)} no está cerrada. Ciérrela en Activos fijos antes de armar la apertura. Si la ` +
  'cierra después, quedará como gasto con la fecha de inicio de la contabilidad; si es de un año anterior, pida al ' +
  'contador que la reclasifique.';

const ACTIVOS_POSTERIORES = (cantidad: number) =>
  cantidad === 1 ? 'Hay 1 activo en uso o dado de baja' : `Hay ${cantidad} activos en uso o dados de baja`;

/** El costo que ya trae la puente no se vuelve a sumar; el demás no está en la apertura. */
export function avisosDeCostosPosteriores({ yaEnLaPuente, fueraDeLaPuente }: CostosPosteriores): string[] {
  const aviso = (cantidad: number, donde: string) =>
    cantidad === 0
      ? []
      : [`${ACTIVOS_POSTERIORES(cantidad)} antes del inicio cuyo costo se capitalizó después. ${donde}`];
  return [
    ...aviso(yaEnLaPuente, 'Ese costo ya está en «Compras de activos por capitalizar»: no lo sume otra vez.'),
    ...aviso(
      fueraDeLaPuente,
      'Ese costo no está en la apertura y puede quedar en construcciones en curso: pida al contador que lo revise y ' +
        'lo reclasifique.',
    ),
  ];
}

export const avisoDeInicioAMitadDeMes = (periodo: string) =>
  `La contabilidad empieza a mitad de mes. La depreciación de ${comoMes(periodo)} completa se registrará al fin de ese ` +
  'mes; no la incluya en su partida de apertura.';

export function avisoDeBajasDelMesDelInicio({ cantidad, cuotaCentavos }: BajasConDepreciacion): string {
  const activos = cantidad === 1 ? 'Hay 1 activo dado' : `Hay ${cantidad} activos dados`;
  return (
    `${activos} de baja en el mes del inicio, antes de él, con depreciación de ese mes por ` +
    `${montoLegible(cuotaCentavos / 100)}. Al cerrar el mes, pida al contador que revise esa depreciación: el activo ` +
    'no está en la apertura.'
  );
}
