import { costoUnitarioDe } from '../../dominio/costeo/escalas.js';
import { aCentavosEnteros, aDiezmilesimas } from '../../dominio/decimales.js';
import type { TipoDeInventario } from '../../dominio/tipos-de-inventario.js';
import type { ExistenciaAlCierreGuardada } from '../puertos/repositorio-de-cierres.js';
import type { SaldoInicialDelAnio } from './puertos-de-reportes.js';

/** Un artículo con lo que había de él en un cierre (sumadas sus bodegas y lo que iba en tránsito entre ellas). */
export interface ArticuloDelCierre {
  codigo: string;
  nombre: string;
  tipoDeInventario: TipoDeInventario;
  /** Diezmilésimas. */
  cantidad: bigint;
  /** Centavos. */
  valor: bigint;
}

/** El costo unitario del artículo en millonésimas: su valor entre su cantidad (0 si no hay cantidad). */
export const costoUnitarioDelArticulo = ({ cantidad, valor }: ArticuloDelCierre): bigint =>
  cantidad > 0n ? costoUnitarioDe(valor, cantidad) : 0n;

/** Junta los renglones por artículo: el tipo es el copiado al cerrar, así que reclasificar después no lo cambia. */
export function articulosDelCierre(filas: readonly ExistenciaAlCierreGuardada[]): ArticuloDelCierre[] {
  const porArticulo = new Map<string, ArticuloDelCierre>();
  for (const fila of filas) {
    const anterior = porArticulo.get(fila.articuloId);
    porArticulo.set(fila.articuloId, {
      codigo: fila.articuloCodigo,
      nombre: fila.articuloNombre,
      tipoDeInventario: fila.tipoDeInventario as TipoDeInventario,
      cantidad: (anterior?.cantidad ?? 0n) + aDiezmilesimas(fila.cantidad),
      valor: (anterior?.valor ?? 0n) + aCentavosEnteros(fila.valor),
    });
  }
  return ordenados([...porArticulo.values()]);
}

/** Los saldos iniciales de un año con la misma forma que lo de un cierre. */
export const articulosDeSaldosIniciales = (saldos: readonly SaldoInicialDelAnio[]): ArticuloDelCierre[] =>
  ordenados(
    saldos.map((saldo) => ({
      codigo: saldo.articuloCodigo,
      nombre: saldo.articuloNombre,
      tipoDeInventario: saldo.tipoDeInventario,
      cantidad: saldo.cantidad,
      valor: saldo.valor,
    })),
  );

const ordenados = (articulos: ArticuloDelCierre[]): ArticuloDelCierre[] =>
  articulos.sort((a, b) => a.tipoDeInventario.localeCompare(b.tipoDeInventario) || a.codigo.localeCompare(b.codigo));
