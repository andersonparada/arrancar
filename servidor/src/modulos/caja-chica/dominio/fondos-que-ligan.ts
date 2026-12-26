import { ErrorEsperado } from '../../core/compartido/dominio/errores.js';
import {
  ligadoPorSuOrigen,
  type CasoDeOrigen,
  type MovimientoLigado,
} from '../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { TipoDeCambioDeMonto, CifrasDelFondo, UsoDelFondo } from './fondos.js';
import { efectivoEsperado } from './monto-del-fondo.js';
import { exigirQueAlcanceElEfectivo } from './reglas-de-comprobantes.js';
import { exigirAnulacionDeAumentoPosible, exigirFondoSinUso, fondoSinElAumento } from './reglas-del-fondo.js';

interface DocumentoDeUnFondo {
  anulado: boolean;
  montoCentavos: number;
  fondoCerrado: boolean;
  cifras: CifrasDelFondo;
}

export interface CambioLigado extends DocumentoDeUnFondo {
  clase: 'cambio';
  tipo: TipoDeCambioDeMonto;
  uso: UsoDelFondo;
  /** Los demás cambios de monto vigentes del fondo. */
  otrosCambios: number;
}

export interface ReposicionLigada extends DocumentoDeUnFondo {
  clase: 'reposicion';
}

/** Un movimiento vivo que generó Caja chica; sin documento, su fondo no es visible para quien mira. */
export interface MovimientoDeUnFondo {
  movimientoId: string;
  conciliado: boolean;
  documento?: CambioLigado | ReposicionLigada;
}

function seRechaza(regla: () => void): boolean {
  try {
    regla();
    return false;
  } catch (error) {
    if (error instanceof ErrorEsperado) return true;
    throw error;
  }
}

function casoDelCambio(cambio: CambioLigado, conciliado: boolean): CasoDeOrigen | null {
  if (cambio.tipo !== 'apertura' && cambio.tipo !== 'aumento') return 'fondo_disminucion';
  const esAumento = cambio.tipo === 'aumento';
  if (conciliado) return esAumento ? 'fondo_aumento_cobrado' : 'fondo_apertura_cobrada';
  if (seRechaza(() => exigirFondoSinUso(cambio.uso, esAumento ? 0 : cambio.otrosCambios))) return 'fondo_usado';
  const sinSaldo =
    esAumento &&
    seRechaza(() => exigirAnulacionDeAumentoPosible(fondoSinElAumento(cambio.cifras, cambio.montoCentavos)));
  return sinSaldo ? 'fondo_aumento_sin_saldo' : null;
}

function casoDeLaReposicion(reposicion: ReposicionLigada, conciliado: boolean): CasoDeOrigen | null {
  if (conciliado) return 'reposicion_cobrada';
  const falta = seRechaza(() =>
    exigirQueAlcanceElEfectivo(efectivoEsperado(reposicion.cifras), reposicion.montoCentavos),
  );
  return falta ? 'reposicion_sin_efectivo' : null;
}

/**
 * Por qué no se anula desde Bancos, con las mismas reglas del rechazo y en este orden: fondo no asignado, fondo cerrado,
 * cobrado y lo demás; `null` si se puede o si el documento ya está anulado.
 */
function casoDelMovimiento({ documento, conciliado }: MovimientoDeUnFondo): CasoDeOrigen | null {
  if (!documento) return 'fondo_no_asignado';
  if (documento.anulado) return null;
  if (documento.fondoCerrado) return 'fondo_cerrado';
  return documento.clase === 'cambio'
    ? casoDelCambio(documento, conciliado)
    : casoDeLaReposicion(documento, conciliado);
}

export function movimientosLigadosAFondos(movimientos: readonly MovimientoDeUnFondo[]): MovimientoLigado[] {
  return movimientos.flatMap((movimiento) => {
    const caso = casoDelMovimiento(movimiento);
    return caso ? [ligadoPorSuOrigen('caja-chica', movimiento.movimientoId, caso)] : [];
  });
}
