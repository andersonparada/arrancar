import type { CostoDeEvento } from '../../../../core/contratos/activos-fijos-puente.contratos.js';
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
}

/**
 * El activo contra la puente (lo comprado, y lo manual anterior a CT-ORI-g) y contra la contrapartida de cada
 * procedencia. Con montos negativos (una nota o una anulación) las líneas van al revés.
 */
export function lineasDelActivo(activo: ActivoDelCosto, costos: readonly CostoContabilizable[]): LineaPlanificada[] {
  const abonos = new Map<string, number>();
  let total = 0;
  for (const { montoCentavos, contrapartida } of costos) {
    total += montoCentavos;
    abonos.set(contrapartida ?? '', (abonos.get(contrapartida ?? '') ?? 0) + montoCentavos);
  }
  const otras = [...abonos].map(([contrapartida, monto]): LineaPlanificada => {
    const { debe, haber } = conSigno('haber', monto);
    return contrapartida
      ? lineaDeContrapartida(contrapartida, debe > 0 ? 'debe' : 'haber', debe + haber)
      : { rol: 'puente_compras_de_activos', debe, haber };
  });
  return [lineaDelCosto(activo, conSigno('debe', total)), ...otras];
}

export const tieneMonto = (lineas: readonly LineaPlanificada[]): boolean =>
  lineas.some(({ debe, haber }) => debe > 0 || haber > 0);

/** Una partida por cada costo de una nota sin marca: deja la puente en cero. */
export function partidasDeNotas(costos: readonly CostoDeEvento[], fecha: string): PartidaPlanificada[] {
  return costos.flatMap(({ compra, clasificacionId }) =>
    compra && !compra.enPuente ? [partidaDeNotaSinMarca(compra, { fecha, clave: clasificacionId })] : [],
  );
}
