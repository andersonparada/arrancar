import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { FormatoDeLaChequera, PropiedadesDeChequera } from '../../dominio/chequera.js';
import { FormatoDeChequeInactivo } from '../../dominio/errores-de-impresion.js';
import type { VersionDePlantilla } from '../../dominio/formatos-de-cheque/version-de-plantilla.js';
import type { RepositorioDePlantillasDeCheque } from '../puertos/repositorio-de-plantillas-de-cheque.js';
import type { RepositorioFormatosDeCheque } from '../puertos/repositorio-formatos-de-cheque.js';
import { ultimaVersionActiva, versionDeLaBase } from './bases-de-cheque.js';

/** Las capas de arriba de la chequera a las que pasa cuando se le asigna un formato. */
export interface DestinoDelFormato {
  /** La base a la que pasa; `null` si queda sin formato. */
  clave: string | null;
  /** La versión de esa base; `null` si queda sin formato. */
  version: VersionDePlantilla | null;
  ajustesDeLaCuenta: Record<string, unknown>;
  /** Solo con plantilla directa: la versión que se fija en la chequera. */
  versionDePlantilla: number | null;
}

interface Repositorios {
  plantillas: RepositorioDePlantillasDeCheque;
  formatos: RepositorioFormatosDeCheque;
}

const SIN_DESTINO: DestinoDelFormato = { clave: null, version: null, ajustesDeLaCuenta: {}, versionDePlantilla: null };

/**
 * A qué base y versión pasa la chequera. La versión de una plantilla directa la fija el servidor (S-5): la misma si ya la
 * usaba, la última activa si es nueva para ella. Un formato de la cuenta lleva la versión que él tiene fijada.
 * @throws RecursoNoEncontrado si el formato o la base no existen; FormatoDeChequeInactivo; PlantillaNoDisponible.
 */
export async function destinoDelFormato(
  repositorios: Repositorios,
  { actual, pedido }: { actual: PropiedadesDeChequera; pedido: FormatoDeLaChequera },
): Promise<DestinoDelFormato> {
  if (pedido.formatoDeChequeId) return destinoDeUnFormato(repositorios, pedido.formatoDeChequeId);
  if (!pedido.plantillaDeCheque) return SIN_DESTINO;
  const { plantillaDeCheque: clave } = pedido;
  const sigueIgual = actual.plantillaDeCheque === clave && actual.versionDePlantilla !== null;
  const version = sigueIgual
    ? await versionDeLaBase(repositorios.plantillas, { clave, numero: actual.versionDePlantilla! })
    : await ultimaVersionActiva(repositorios.plantillas, clave);
  return { clave, version, ajustesDeLaCuenta: {}, versionDePlantilla: version.numero };
}

async function destinoDeUnFormato({ plantillas, formatos }: Repositorios, id: string): Promise<DestinoDelFormato> {
  const formato = await formatos.buscar(Identificador.desde(id));
  if (!formato) throw new RecursoNoEncontrado('El formato de cheque');
  if (!formato.estaActivo) throw new FormatoDeChequeInactivo();
  const { base, versionDeBase, ajustes } = formato.instantanea();
  const version = await versionDeLaBase(plantillas, { clave: base, numero: versionDeBase });
  return { clave: base, version, ajustesDeLaCuenta: ajustes, versionDePlantilla: null };
}

/** La base de la que viene la chequera: la de su plantilla directa o la de su formato; `null` si no tenía formato. */
export async function claveDeLaBaseActual(
  formatos: RepositorioFormatosDeCheque,
  actual: PropiedadesDeChequera,
): Promise<string | null> {
  if (actual.plantillaDeCheque) return actual.plantillaDeCheque;
  if (!actual.formatoDeChequeId) return null;
  const formato = await formatos.buscar(Identificador.desde(actual.formatoDeChequeId));
  return formato?.instantanea().base ?? null;
}
