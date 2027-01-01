import type { CostoDeEvento, HallazgoDeSalida } from '../../../../core/contratos/activos-fijos-puente.contratos.js';
import { ejercicioDe, type CostoConFechaPropia } from '../costo-con-fecha.js';
import { VersionNoSoportada } from '../errores-de-hechos.js';
import type { EventoParaRegla, LineaPlanificada, PartidaPlanificada } from '../plan-de-hecho.js';
import { partidaDeNotaSinMarca } from './activos-fijos-clasificacion.js';
import { contrario, enElLado, type Lado } from './activos-fijos-gasto.js';
import { lineaDeContrapartida } from './activos-fijos-costos-manuales.js';

/**
 * La versión 2 de los eventos de costos dice de qué compra o de qué procedencia viene cada uno (CT-ORI-g); la 3 agrega la
 * fecha propia del costo (CT-ORI-l).
 */
export function exigirVersionDeCostos({ nombre, version }: EventoParaRegla): void {
  if (version > 3) throw new VersionNoSoportada(nombre, version);
}

/** Solo los costos de una línea de compra o manuales llevan partida; los demás orígenes los asienta otro módulo o ninguno. */
export function contabilizaElCosto(origen: string): boolean {
  return origen === 'linea_de_compra' || origen === 'manual';
}

/** Con monto negativo, al lado contrario. */
const conSigno = (lado: Lado, monto: number) => enElLado(monto > 0 ? lado : contrario(lado), Math.abs(monto));

export interface ActivoDelCosto {
  claseId: string;
  enConstruccion: boolean;
  /** Pasar de obra no cambia de año ni de cuenta: la contrapartida se queda como está. */
  esReclasificacion?: boolean;
}

/** La cuenta donde está el costo: «construcciones en curso» mientras el activo no se pone en uso; luego la de su clase. */
export function lineaDelCosto(activo: ActivoDelCosto, monto: { debe: number; haber: number }): LineaPlanificada {
  return activo.enConstruccion
    ? { rol: 'construcciones_en_curso', ...monto }
    : { rol: 'activo_fijo', llave: activo.claseId, ...monto };
}

/** Lo que hace falta saber de cada costo para armar el lado del activo; la versión 1 no trae procedencia. */
export interface CostoContabilizable {
  montoCentavos: number;
  contrapartida?: string | null;
  /** Desde la versión 3 de los eventos. */
  fechaDelCosto?: string;
  clasificacionId?: string;
  /** Solo en una anulación. */
  salida?: HallazgoDeSalida;
}

function fechaPropiaDe(activo: ActivoDelCosto, costo: CostoContabilizable): CostoConFechaPropia | undefined {
  const { contrapartida, fechaDelCosto, salida, clasificacionId } = costo;
  if (!contrapartida || !fechaDelCosto || activo.esReclasificacion) return undefined;
  return { fechaDelCosto, raiz: salida && { salida, clave: clasificacionId! } };
}

interface Abono {
  contrapartida: string | null | undefined;
  monto: number;
  costoConFecha?: CostoConFechaPropia;
}

/** Lo que abona cada procedencia; los costos manuales de años distintos van en líneas distintas. */
function abonosDe(activo: ActivoDelCosto, costos: readonly CostoContabilizable[]): Abono[] {
  const abonos = new Map<string, Abono>();
  for (const costo of costos) {
    const { contrapartida, montoCentavos } = costo;
    const costoConFecha = fechaPropiaDe(activo, costo);
    const anio = costoConFecha ? ejercicioDe(costoConFecha.fechaDelCosto) : '';
    const clave = `${contrapartida ?? ''}|${anio}`;
    const antes = abonos.get(clave)?.monto ?? 0;
    abonos.set(clave, { contrapartida, monto: antes + montoCentavos, costoConFecha });
  }
  return [...abonos.values()];
}

function lineaDelAbono({ contrapartida, monto, costoConFecha }: Abono): LineaPlanificada {
  const { debe, haber } = conSigno('haber', monto);
  if (!contrapartida) return { rol: 'puente_compras_de_activos', debe, haber };
  const linea = lineaDeContrapartida(contrapartida, debe > 0 ? 'debe' : 'haber', debe + haber);
  return costoConFecha ? { ...linea, costoConFecha } : linea;
}

/**
 * El activo contra la puente (lo comprado, y lo manual anterior a CT-ORI-g) y contra la contrapartida de cada
 * procedencia. Con montos negativos (una nota o una anulación) las líneas van al revés.
 */
export function lineasDelActivo(activo: ActivoDelCosto, costos: readonly CostoContabilizable[]): LineaPlanificada[] {
  const total = costos.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  return [lineaDelCosto(activo, conSigno('debe', total)), ...abonosDe(activo, costos).map(lineaDelAbono)];
}

export const tieneMonto = (lineas: readonly LineaPlanificada[]): boolean =>
  lineas.some(({ debe, haber }) => debe > 0 || haber > 0);

/** Una partida por cada costo de una nota sin marca: deja la puente en cero. */
export function partidasDeNotas(costos: readonly CostoDeEvento[], fecha: string): PartidaPlanificada[] {
  return costos.flatMap(({ compra, clasificacionId }) =>
    compra && !compra.enPuente ? [partidaDeNotaSinMarca(compra, { fecha, clave: clasificacionId })] : [],
  );
}
