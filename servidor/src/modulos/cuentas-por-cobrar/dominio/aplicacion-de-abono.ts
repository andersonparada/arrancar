import { admiteNotas, esDeControl } from './clase-del-cargo.js';
import { etiquetaDe, fechaDeEfecto, porqueNoAntes, type DocumentoPorCobrar } from './documento-por-cobrar.js';
import {
  AplicacionMayorQueElSaldo,
  AplicacionMayorQueElSaldoLibre,
  CargoNoDisponible,
  CargoRepetido,
  ClasesDistintasSinCruce,
  FechaDeAplicacionInvalida,
  MontoDeAplicacionInvalido,
  MotivoInvalido,
  NoEsAbonoConSaldo,
  NotaSinFacturaQueCorregir,
} from './errores-de-aplicaciones.js';
import type { AplicacionACargo } from './reparto-de-abono.js';

const MAXIMO_DEL_MOTIVO = 300;

/** Un cargo con lo que todavía se debe de él, en centavos. */
export interface CargoConSaldoParaAplicar {
  documento: DocumentoPorCobrar;
  saldoCentavos: number;
}

/** Un abono con su saldo libre, en centavos. */
export interface AbonoConSaldoParaAplicar {
  documento: DocumentoPorCobrar;
  saldoLibreCentavos: number;
}

/**
 * Los montos pedidos, ya en centavos y sin repetir cargo.
 * @throws MontoDeAplicacionInvalido si algún monto no es mayor que cero.
 * @throws CargoRepetido si un cargo aparece dos veces.
 */
export function exigirLineasValidas(lineas: readonly AplicacionACargo[]): void {
  const vistos = new Set<string>();
  lineas.forEach(({ cargoId, montoCentavos }, indice) => {
    if (montoCentavos <= 0) throw new MontoDeAplicacionInvalido(indice);
    if (vistos.has(cargoId)) throw new CargoRepetido(indice);
    vistos.add(cargoId);
  });
}

/** @throws NoEsAbonoConSaldo si no es un abono vigente. */
export function exigirAbonoQueSeAplica(abono: DocumentoPorCobrar): void {
  if (abono.clase !== 'abono' || abono.estado !== 'vigente') throw new NoEsAbonoConSaldo(etiquetaDe(abono));
}

/**
 * @throws CargoNoDisponible si no es un cargo vigente del mismo cliente del abono.
 * @throws NotaSinFacturaQueCorregir si el cargo no tiene factura que una nota corrija («Otro cargo»).
 * @throws ClasesDistintasSinCruce si uno es de control y el otro fiscal.
 */
export function exigirCargoDisponible(abono: DocumentoPorCobrar, cargo: DocumentoPorCobrar, indice: number): void {
  const disponible = cargo.clase === 'cargo' && cargo.estado === 'vigente' && cargo.clienteId === abono.clienteId;
  if (!disponible) throw new CargoNoDisponible(etiquetaDe(cargo), indice);
  if (!admiteNotas(cargo)) throw new NotaSinFacturaQueCorregir(indice);
  if (esDeControl(abono) !== esDeControl(cargo)) throw new ClasesDistintasSinCruce(etiquetaDe(cargo), indice);
}

/**
 * Cada monto cabe en el saldo de su cargo y la suma cabe en el saldo libre del abono.
 * @throws AplicacionMayorQueElSaldo, AplicacionMayorQueElSaldoLibre
 */
export function exigirMontosQueCaben(
  abono: AbonoConSaldoParaAplicar,
  cargos: ReadonlyMap<string, CargoConSaldoParaAplicar>,
  lineas: readonly AplicacionACargo[],
): void {
  lineas.forEach(({ cargoId, montoCentavos }, indice) => {
    const cargo = cargos.get(cargoId)!;
    if (montoCentavos > cargo.saldoCentavos) {
      throw new AplicacionMayorQueElSaldo(etiquetaDe(cargo.documento), cargo.saldoCentavos, indice);
    }
  });
  const suma = lineas.reduce((total, { montoCentavos }) => total + montoCentavos, 0);
  if (suma > abono.saldoLibreCentavos) {
    throw new AplicacionMayorQueElSaldoLibre(etiquetaDe(abono.documento), abono.saldoLibreCentavos);
  }
}

/** El día de entrada más reciente de los documentos: desde ahí la aplicación puede rebajar. */
export function fechaMinimaDeAplicacion(
  documentos: readonly Pick<DocumentoPorCobrar, 'fechaEmision' | 'ingresadoEl'>[],
): string {
  return fechaDeEfecto('0000-01-01', ...documentos);
}

/** La fecha del acuerdo: no futura y no anterior a la entrada de ningún documento que toca. @throws FechaDeAplicacionInvalida */
export function exigirFechaDeAplicacion(fecha: string, hoy: string, documentos: readonly DocumentoPorCobrar[]): void {
  const minima = fechaMinimaDeAplicacion(documentos);
  if (fecha > hoy || fecha < minima) throw new FechaDeAplicacionInvalida(minima, porqueNoAntes(minima, documentos));
}

type ExtremoDeAplicacion = Pick<DocumentoPorCobrar, 'id' | 'documentoId'>;

/** La de la nota a la factura que corrige, a cualquiera de los cargos de ese documento: no se quita a mano. */
export function esAplicacionAutomatica(corregido: ExtremoDeAplicacion | null, cargo: ExtremoDeAplicacion): boolean {
  if (!corregido) return false;
  return corregido.id === cargo.id || (cargo.documentoId !== null && corregido.documentoId === cargo.documentoId);
}

/**
 * El mismo dinero no cuenta dos veces en un corte: no se usa con fecha anterior al último día en que quedó libre (se
 * quitó una aplicación o se anuló una devolución); ese mismo día sí. @throws FechaDeAplicacionInvalida
 */
export function exigirDineroYaLibre(fecha: string, liberado: string | null): void {
  if (liberado !== null && fecha < liberado) {
    throw new FechaDeAplicacionInvalida(
      liberado,
      null,
      `Ese dinero quedó libre el ${liberado}. Use esa fecha o una posterior.`,
    );
  }
}

/** El motivo sin espacios sobrantes: de 1 a 300 caracteres. @throws MotivoInvalido */
export function motivoValido(motivo: string): string {
  const limpio = motivo.trim();
  if (limpio.length === 0 || limpio.length > MAXIMO_DEL_MOTIVO) throw new MotivoInvalido();
  return limpio;
}
