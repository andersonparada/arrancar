import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { CampoFueraDelPapel } from '../../dominio/errores-de-formatos-de-cheque.js';
import { FormatoDeChequeInvalido } from '../../dominio/errores-de-impresion.js';
import { exigirQueCabeEnElPapel } from '../../dominio/formatos-de-cheque/limites-del-papel.js';
import type { AjustesDeChequerasDelFormato } from '../puertos/ajustes-de-chequeras-del-formato.js';
import type { RepositorioChequeras } from '../puertos/repositorio-chequeras.js';
import type { ChequerasQueNoCaben } from './errores-de-adopcion.js';
import { resolverEnCapas } from './resolucion-en-capas.js';

/** Las dos capas de arriba de la chequera: la versión de la base y los ajustes de la cuenta. */
export interface CapasDeLaCuenta {
  base: unknown;
  ajustesDeCuenta: unknown;
}

/** Si el ajuste fino sigue siendo válido y dentro del papel con esas capas (la revisión de §13.4 y §13.5). */
export function elAjusteCabe(capas: CapasDeLaCuenta, ajusteDeChequera: unknown): boolean {
  try {
    exigirQueCabeEnElPapel(resolverEnCapas({ ...capas, ajusteDeChequera }).formato);
    return true;
  } catch (error) {
    if (error instanceof CampoFueraDelPapel || error instanceof FormatoDeChequeInvalido) return false;
    throw error;
  }
}

/**
 * Revisa el ajuste fino de las chequeras que usan un formato, **de todas las empresas de la cuenta** (S-1). Las de la
 * empresa activa se nombran por su serie (se leen con la RLS de siempre); de las demás solo se cuenta cuántas.
 */
export class RevisorDeAjustesFinos {
  constructor(
    private readonly ajustes: AjustesDeChequerasDelFormato,
    private readonly chequeras: RepositorioChequeras,
  ) {}

  /** Cuántas chequeras (de cualquier empresa de la cuenta) ajustan el formato. */
  async cuantasLoAjustan(formatoId: string): Promise<number> {
    return (await this.ajustes.de(formatoId)).length;
  }

  /** Las chequeras cuyo ajuste ya no cabe con las capas nuevas. */
  async queNoCaben(operador: Operador, formatoId: string, capas: CapasDeLaCuenta): Promise<ChequerasQueNoCaben> {
    const resultado: ChequerasQueNoCaben = { deLaEmpresa: [], deOtrasEmpresas: 0 };
    for (const { chequeraId, empresaId, ajuste } of await this.ajustes.de(formatoId)) {
      if (elAjusteCabe(capas, ajuste)) continue;
      if (empresaId !== operador.empresaId) resultado.deOtrasEmpresas += 1;
      else resultado.deLaEmpresa.push(await this.nombreDe(chequeraId));
    }
    return resultado;
  }

  private async nombreDe(chequeraId: string): Promise<string> {
    const chequera = await this.chequeras.buscar(Identificador.desde(chequeraId));
    return chequera?.descripcion ?? chequeraId;
  }
}

/** `true` si alguna chequera no cabe. */
export const hayQueNoCaben = ({ deLaEmpresa, deOtrasEmpresas }: ChequerasQueNoCaben): boolean =>
  deLaEmpresa.length + deOtrasEmpresas > 0;
