import { FormatoDeChequeInvalido } from '../../dominio/errores-de-impresion.js';
import { huellaDelFormato } from '../../dominio/formatos-de-cheque/huella-del-formato.js';
import type { VersionDePlantilla } from '../../dominio/formatos-de-cheque/version-de-plantilla.js';
import type { FormatoDeChequeDto, FormatoDeChequeGuardadoDto } from '../dto/formato-de-cheque.dto.js';
import type { RepositorioDePlantillasDeCheque } from '../puertos/repositorio-de-plantillas-de-cheque.js';
import { resolverEnCapas } from './resolucion-en-capas.js';

/**
 * Completa lo guardado de un formato con lo que se deriva al leer (§13.6): si está probado (su huella actual es la que
 * se probó) y si hay una versión nueva de su base. Nada de esto se guarda.
 */
export class PresentadorDeFormatos {
  constructor(private readonly plantillas: RepositorioDePlantillasDeCheque) {}

  async presentar(guardados: readonly FormatoDeChequeGuardadoDto[]): Promise<FormatoDeChequeDto[]> {
    const presentados: FormatoDeChequeDto[] = [];
    for (const guardado of guardados) presentados.push(await this.presentarUno(guardado));
    return presentados;
  }

  async presentarUno(guardado: FormatoDeChequeGuardadoDto): Promise<FormatoDeChequeDto> {
    const { huellaProbada, probadoPor: _probadoPor, probadoEn, ...visible } = guardado;
    const fijada = await this.plantillas.version(guardado.base, guardado.versionDeBase);
    const probado = fijada !== null && huellaProbada !== null && huellaProbada === huellaDeLaCuenta(fijada, guardado);
    return {
      ...visible,
      probado,
      probadoEn: probado ? probadoEn : null,
      versionNueva: fijada ? await this.versionNueva(fijada) : null,
    };
  }

  /** La última versión activa de la misma base, si trae otros datos que la fijada. */
  private async versionNueva(fijada: VersionDePlantilla): Promise<FormatoDeChequeDto['versionNueva']> {
    const ultima = await this.plantillas.ultimaVersion(fijada.clave);
    if (!ultima?.activa || ultima.numero <= fijada.numero || ultima.huella === fijada.huella) return null;
    return { version: ultima.numero, motivo: ultima.motivo };
  }
}

/** La huella del formato de la cuenta (base + ajustes); `null` si hoy no cumple el esquema (dañado). */
function huellaDeLaCuenta(base: VersionDePlantilla, { ajustes }: FormatoDeChequeGuardadoDto): string | null {
  try {
    const { formato } = resolverEnCapas({ base: base.formato, ajustesDeCuenta: ajustes, ajusteDeChequera: {} });
    return huellaDelFormato(formato);
  } catch (error) {
    if (error instanceof FormatoDeChequeInvalido) return null;
    throw error;
  }
}
