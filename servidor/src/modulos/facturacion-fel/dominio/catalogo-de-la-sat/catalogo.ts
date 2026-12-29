import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';
import { vigenteEl, type DatoDeLaSat } from './dato.js';
import { CATALOGO_DE_FRASES, claveDeFrase, type Frase } from './frases.js';
import { NUCLEO_DEL_CATALOGO } from './nucleo.js';
import { CATALOGO_DE_TIPOS, type TipoDeDteEmitible } from './tipos-de-dte.js';

/** Se guarda con cada solicitud: cambia cuando cambia algún dato. */
export const VERSION_DEL_CATALOGO = '2026-12-28';

export class CatalogoPorConfirmar extends ReglaDeNegocioInfringida {
  readonly codigo = 'catalogo_por_confirmar';

  constructor(faltan: string[]) {
    super(`Todavía no se puede facturar de verdad: falta confirmar ${faltan.join('; ')}.`, { faltan });
  }
}

export interface UsoDelCatalogo {
  tipos: readonly TipoDeDteEmitible[];
  frases: readonly Frase[];
  dia: string;
}

const confirmado = (versiones: readonly DatoDeLaSat[] | undefined, dia: string) =>
  vigenteEl(versiones ?? [], dia)?.cotejo === 'confirmado';

/** Lo que falta confirmar para facturar de verdad con esos tipos y frases; vacío si no falta nada. */
export function faltaPorConfirmar({ tipos, frases, dia }: UsoDelCatalogo): string[] {
  const nucleo = NUCLEO_DEL_CATALOGO.filter((dato) => !confirmado([dato], dia)).map((dato) => dato.nombre);
  const deTipos = tipos.filter((tipo) => !confirmado(CATALOGO_DE_TIPOS[tipo], dia)).map((tipo) => `el tipo ${tipo}`);
  const deFrases = [...new Set(frases.map(claveDeFrase))]
    .filter((clave) => !confirmado(CATALOGO_DE_FRASES.get(clave), dia))
    .map((clave) => `la frase ${clave}`);
  return [...nucleo, ...deTipos, ...deFrases];
}
