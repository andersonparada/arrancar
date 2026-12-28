import { diasEntre } from './edad.js';
import { CriasPorPartoFueraDeRango, PartoInvalido } from './errores-de-reproduccion.js';
import { CATALOGO_DE_ESPECIES, type Especie } from './especies.js';

export const TIPOS_DE_PARTO = ['normal', 'asistido', 'cesarea', 'aborto', 'nacido_muerto'] as const;
export type TipoDeParto = (typeof TIPOS_DE_PARTO)[number];

/** El tope de la base para cada conteo de crías (`check` 0–30); el de la especie lo aplica el dominio. */
const MAXIMO_DE_LA_BASE = 30;

/** Un aborto no cuenta como parto de cría: ni hace «vaca» a la novilla ni entra a los intervalos entre partos. */
export const cuentaComoParto = (tipo: TipoDeParto): boolean => tipo !== 'aborto';

/** Lo que revisa el dominio de un parto. */
export interface DatosParaRevisarDelParto {
  tipo: TipoDeParto;
  criasVivas: number;
  criasMuertas: number;
  criasMomificadas: number;
}

const esConteoValido = (valor: number): boolean => Number.isInteger(valor) && valor >= 0 && valor <= MAXIMO_DE_LA_BASE;

function exigirConteos(datos: DatosParaRevisarDelParto): void {
  const { criasVivas, criasMuertas, criasMomificadas } = datos;
  if (![criasVivas, criasMuertas, criasMomificadas].every(esConteoValido))
    throw new PartoInvalido(`Las crías van de 0 a ${MAXIMO_DE_LA_BASE}, en números enteros.`);
}

function exigirCoherenciaDelTipo(datos: DatosParaRevisarDelParto): void {
  const { tipo, criasVivas, criasMuertas, criasMomificadas } = datos;
  const sinVivas = tipo === 'aborto' || tipo === 'nacido_muerto';
  if (sinVivas && criasVivas > 0) throw new PartoInvalido('Un aborto o un nacido muerto no tiene crías vivas.');
  if (tipo === 'aborto' || criasVivas + criasMuertas >= 1) return;
  if (criasMomificadas > 0) throw new PartoInvalido('Si solo salieron momias, anótelo como aborto.');
  throw new PartoInvalido('El parto debe tener al menos una cría, viva o muerta.');
}

/**
 * Las crías del parto no pasan del máximo de su especie (`criasMaximasPorParto` del catálogo; una especie sin máximo no
 * lleva su reproducción en el sistema).
 * @throws CriasPorPartoFueraDeRango si pasan.
 */
export function exigirCriasDentroDelMaximo(datos: DatosParaRevisarDelParto, especie: Especie): void {
  const maximo = CATALOGO_DE_ESPECIES[especie].criasMaximasPorParto;
  const total = datos.criasVivas + datos.criasMuertas + datos.criasMomificadas;
  if (maximo !== null && total > maximo)
    throw new CriasPorPartoFueraDeRango(
      `${CATALOGO_DE_ESPECIES[especie].nombre} tiene hasta ${maximo} crías por parto: se anotaron ${total}.`,
    );
}

/**
 * Revisa el tipo, los conteos de crías y el máximo de la especie.
 * @throws PartoInvalido si el tipo no existe, un conteo no es válido o no cuadra con el tipo.
 * @throws CriasPorPartoFueraDeRango si pasan del máximo de la especie.
 */
export function exigirDatosDelParto(datos: DatosParaRevisarDelParto, especie: Especie): void {
  if (!TIPOS_DE_PARTO.includes(datos.tipo)) throw new PartoInvalido('El tipo de parto no existe.');
  exigirConteos(datos);
  exigirCoherenciaDelTipo(datos);
  exigirCriasDentroDelMaximo(datos, especie);
}

/**
 * La fecha del parto vigente de la madre que queda a menos de `diasMinimos` del nuevo, si lo hay: un parto tan seguido
 * suele ser un error de captura del anterior, así que solo se avisa (`dias_minimos_entre_partos`, por especie). Los
 * abortos no cuentan, ni como el nuevo ni como el anterior. Sin mínimo para la especie, nunca avisa.
 */
export function partoMuyCercano(
  previos: readonly { fecha: string; tipo: TipoDeParto }[],
  nuevo: { fecha: string; tipo: TipoDeParto },
  diasMinimos: number | null,
): string | null {
  if (diasMinimos === null || !cuentaComoParto(nuevo.tipo)) return null;
  const cercano = previos.find(
    (previo) => cuentaComoParto(previo.tipo) && Math.abs(diasEntre(previo.fecha, nuevo.fecha)) < diasMinimos,
  );
  return cercano?.fecha ?? null;
}
