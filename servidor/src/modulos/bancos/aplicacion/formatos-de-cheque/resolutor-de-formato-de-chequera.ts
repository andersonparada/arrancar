import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import {
  ChequeraSinFormatoDeImpresion,
  FormatoDeChequeDañado,
  FormatoDeChequeInvalido,
} from '../../dominio/errores-de-impresion.js';
import { huellaDelFormato } from '../../dominio/formatos-de-cheque/huella-del-formato.js';
import type { FormatoDeCheque } from '../../dominio/formatos-de-cheque/tipos.js';
import type { VersionDePlantilla } from '../../dominio/formatos-de-cheque/version-de-plantilla.js';
import type { RepositorioDePlantillasDeCheque } from '../puertos/repositorio-de-plantillas-de-cheque.js';
import type { RepositorioFormatosDeCheque } from '../puertos/repositorio-formatos-de-cheque.js';
import { avisosDeLaBase } from './avisos-de-la-base.js';
import { origenDeLasHojas, type OrigenDeLasHojas } from './origen-de-las-hojas.js';
import { estadoDeLaPrueba, type ResultadoDeLaPrueba } from './prueba-del-formato.js';
import { resolverEnCapas, type FormatoEnCapas } from './resolucion-en-capas.js';

type Objeto = Record<string, unknown>;

/** Las tres capas de una chequera tal como están guardadas, para resolverlas. */
export interface CapasGuardadasDeLaChequera {
  /** Cómo se nombra en un aviso: `serie A`. */
  descripcion: string;
  formatoDeChequeId: string | null;
  plantillaDeCheque: string | null;
  versionDePlantilla: number | null;
  ajusteDeFormato: Objeto;
  huellaProbada: string | null;
}

export interface FormatoResueltoDeLaChequera extends ResultadoDeLaPrueba {
  /** El nombre del formato de la cuenta, o el de la base si la chequera la usa directa. */
  nombre: string;
  base: { clave: string; version: number };
  capas: { base: FormatoDeCheque; ajustesDeLaCuenta: Objeto; ajusteDeLaChequera: Objeto };
  /** Base + cuenta + chequera: lo que se imprime. */
  formato: FormatoDeCheque;
  huella: string;
  origenes: OrigenDeLasHojas;
  /** Hojas del ajuste fino que ya no tienen dónde aplicarse (no fallan ni cuentan). */
  huerfanos: string[];
  /** Versión nueva de la base, base retirada y ajustes huérfanos; no bloquean. */
  avisos: string[];
}

interface CapasDeArriba {
  nombre: string;
  version: VersionDePlantilla;
  ajustesDeLaCuenta: Objeto;
  /** La huella probada del formato de la cuenta; `null` en una base directa. */
  huellaProbadaDelFormato: string | null;
}

interface ResolucionDeCapas {
  chequera: CapasGuardadasDeLaChequera;
  arriba: CapasDeArriba;
  resuelto: FormatoEnCapas;
}

/** Resuelve el formato de una chequera en sus tres capas, con su huella, su prueba y sus avisos. */
export class ResolutorDeFormatoDeChequera {
  constructor(
    private readonly formatos: RepositorioFormatosDeCheque,
    private readonly plantillas: RepositorioDePlantillasDeCheque,
  ) {}

  /**
   * @throws ChequeraSinFormatoDeImpresion si no tiene formato; RecursoNoEncontrado si el formato o la versión no existen.
   * @throws FormatoDeChequeDañado si alguna capa dejó de ser válida.
   */
  async resolver(chequera: CapasGuardadasDeLaChequera): Promise<FormatoResueltoDeLaChequera> {
    const arriba = await this.capasDeArriba(chequera);
    const resuelto = this.resolverCapas(arriba, chequera.ajusteDeFormato);
    const contexto = { chequera, arriba, resuelto };
    const { clave, numero, formato: base } = arriba.version;
    return {
      ...(await this.probar(contexto)),
      nombre: arriba.nombre,
      base: { clave, version: numero },
      capas: { base, ajustesDeLaCuenta: arriba.ajustesDeLaCuenta, ajusteDeLaChequera: chequera.ajusteDeFormato },
      formato: resuelto.formato,
      huella: huellaDelFormato(resuelto.formato),
      origenes: origenDeLasHojas({ ...capasDe(contexto), resuelto: resuelto.formato, huerfanos: resuelto.huerfanos }),
      huerfanos: resuelto.huerfanos,
      avisos: avisosDeLaBase({
        fijada: arriba.version,
        ultima: await this.plantillas.ultimaVersion(clave),
        huerfanos: resuelto.huerfanos,
      }),
    };
  }

  private async capasDeArriba(chequera: CapasGuardadasDeLaChequera): Promise<CapasDeArriba> {
    if (chequera.plantillaDeCheque) {
      const version = await this.version(chequera.plantillaDeCheque, chequera.versionDePlantilla ?? 1);
      return { nombre: version.nombre, version, ajustesDeLaCuenta: {}, huellaProbadaDelFormato: null };
    }
    if (!chequera.formatoDeChequeId) throw new ChequeraSinFormatoDeImpresion(chequera.descripcion);
    const guardado = await this.formatos.buscar(Identificador.desde(chequera.formatoDeChequeId));
    if (!guardado) throw new RecursoNoEncontrado('El formato de cheque');
    const propiedades = guardado.instantanea();
    return {
      nombre: propiedades.nombre,
      version: await this.version(propiedades.base, propiedades.versionDeBase),
      ajustesDeLaCuenta: propiedades.ajustes,
      huellaProbadaDelFormato: propiedades.huellaProbada,
    };
  }

  private async version(clave: string, numero: number): Promise<VersionDePlantilla> {
    const version = await this.plantillas.version(clave, numero);
    if (!version) throw new RecursoNoEncontrado('La plantilla de cheque');
    return version;
  }

  private resolverCapas({ nombre, version, ajustesDeLaCuenta }: CapasDeArriba, ajusteDeChequera: Objeto) {
    try {
      return resolverEnCapas({ base: version.formato, ajustesDeCuenta: ajustesDeLaCuenta, ajusteDeChequera });
    } catch (error) {
      if (error instanceof FormatoDeChequeInvalido) throw new FormatoDeChequeDañado(nombre);
      throw error;
    }
  }

  private async probar(contexto: ResolucionDeCapas): Promise<ResultadoDeLaPrueba> {
    const { chequera, arriba, resuelto } = contexto;
    const datos = {
      huella: huellaDelFormato(resuelto.formato),
      esFormatoDeLaCuenta: chequera.formatoDeChequeId !== null,
      tieneAjusteFino: Object.keys(chequera.ajusteDeFormato).length > 0,
      descripcionDeLaChequera: chequera.descripcion,
      versionDeBase: arriba.version.numero,
      huellaProbadaDelFormato: arriba.huellaProbadaDelFormato,
      huellaProbadaDeLaChequera: chequera.huellaProbada,
    };
    const sinOtras = estadoDeLaPrueba({ ...datos, huellasDeOtrasVersiones: [] });
    const huboPrueba = datos.huellaProbadaDelFormato !== null || datos.huellaProbadaDeLaChequera !== null;
    if (sinOtras.probado || !huboPrueba) return sinOtras;
    return estadoDeLaPrueba({ ...datos, huellasDeOtrasVersiones: await this.huellasDeOtrasVersiones(contexto) });
  }

  /** Lo que habrían dado las otras versiones de la base con las mismas capas de encima: para decir «adoptó la versión N». */
  private async huellasDeOtrasVersiones({ arriba, chequera }: ResolucionDeCapas): Promise<string[]> {
    const versiones = await this.plantillas.versiones(arriba.version.clave);
    const huellas: string[] = [];
    for (const otra of versiones.filter((version) => version.numero !== arriba.version.numero)) {
      try {
        const capas = { base: otra.formato, ajustesDeCuenta: arriba.ajustesDeLaCuenta };
        huellas.push(
          huellaDelFormato(resolverEnCapas({ ...capas, ajusteDeChequera: chequera.ajusteDeFormato }).formato),
        );
      } catch (error) {
        if (!(error instanceof FormatoDeChequeInvalido)) throw error;
      }
    }
    return huellas;
  }
}

function capasDe({ arriba, chequera }: ResolucionDeCapas) {
  return { ajustesDeLaCuenta: arriba.ajustesDeLaCuenta, ajusteDeLaChequera: chequera.ajusteDeFormato };
}
