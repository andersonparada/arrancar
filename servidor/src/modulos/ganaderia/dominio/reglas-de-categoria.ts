import type { Evaluado, ReglaDeCategoria } from './categoria-propuesta.js';
import type { Sexo } from './datos-del-animal.js';
import type { Especie } from './especies.js';

type Condicion = (evaluado: Evaluado) => boolean;

const desdeLosDias = (umbral: number | null, dias: number) => umbral !== null && dias >= umbral;
const desdeLosMeses = (umbral: number | null, meses: number) => umbral !== null && meses >= umbral;

const haParido: Condicion = ({ animal }) => animal.partos > 0;
const destetado: Condicion = ({ dias, umbrales }) => desdeLosDias(umbrales.diasDeDestete, dias);
const castradoYDestetado: Condicion = (e) => e.animal.castrado && destetado(e);
const enEdadDeReemplazo: Condicion = ({ meses, umbrales }) => desdeLosMeses(umbrales.mesesHembraDeReemplazo, meses);
const adulto: Condicion = ({ meses, umbrales }) => desdeLosMeses(umbrales.mesesDeAdulto, meses);
const esReproductor: Condicion = ({ animal }) => !animal.castrado && animal.proposito === 'reproductor';
const reproductor: Condicion = (e) => esReproductor(e) && desdeLosMeses(e.umbrales.mesesMachoReproductor, e.meses);
const siempre: Condicion = () => true;

const regla = (sexo: Sexo, categoria: string, cuando: Condicion): ReglaDeCategoria => ({ sexo, categoria, cuando });
const hembra = (categoria: string, cuando: Condicion) => regla('hembra', categoria, cuando);
const macho = (categoria: string, cuando: Condicion) => regla('macho', categoria, cuando);

/** Reglas de bovinos y búfalos (`docs/modulos/diseno-ganaderia.md` §3.2): parto, edad y castración. */
const BOVINAS: readonly ReglaDeCategoria[] = [
  hembra('vaca', haParido),
  hembra('novilla', enEdadDeReemplazo),
  hembra('destete_hembra', destetado),
  hembra('ternera', siempre),
  macho('toro', reproductor),
  macho('novillo', castradoYDestetado),
  macho('torete', (e) => !e.animal.castrado && desdeLosMeses(e.umbrales.mesesHembraDeReemplazo, e.meses)),
  macho('destete_macho', destetado),
  macho('ternero', siempre),
];

/** Ovejas y cabras: la hembra es adulta al parir; el macho, si es reproductor y tiene la edad. */
const deRumiantesMenores = (nombres: Record<'adulta' | 'joven' | 'cria', string>, machos: MachosMenores) => [
  hembra(nombres.adulta, haParido),
  hembra(nombres.joven, destetado),
  hembra(nombres.cria, siempre),
  macho(machos.reproductor, reproductor),
  macho(machos.castrado, castradoYDestetado),
  macho(machos.joven, destetado),
  macho(machos.cria, siempre),
];

type MachosMenores = Record<'reproductor' | 'castrado' | 'joven' | 'cria', string>;

const OVINAS = deRumiantesMenores(
  { adulta: 'oveja', joven: 'borrega', cria: 'cordera' },
  { reproductor: 'carnero', castrado: 'capon', joven: 'borrego', cria: 'cordero' },
);

const CAPRINAS = deRumiantesMenores(
  { adulta: 'cabra', joven: 'cabra_de_reemplazo', cria: 'cabrita' },
  { reproductor: 'macho_cabrio', castrado: 'castrado', joven: 'macho_joven', cria: 'cabrito' },
);

/** Caballos, burros y mulas: adultos a los meses de adulto (la hembra, también al parir). */
const EQUINAS: readonly ReglaDeCategoria[] = [
  hembra('yegua', (e) => haParido(e) || adulto(e)),
  hembra('potranca', siempre),
  macho('semental', (e) => esReproductor(e) && adulto(e)),
  macho('caballo', adulto),
  macho('potro', siempre),
];

const ASNALES: readonly ReglaDeCategoria[] = [
  hembra('burra', (e) => haParido(e) || adulto(e)),
  hembra('cria_de_burro', siempre),
  macho('garanon', (e) => esReproductor(e) && adulto(e)),
  macho('burro', adulto),
  macho('cria_de_burro', siempre),
];

const MULARES: readonly ReglaDeCategoria[] = [
  hembra('mula', adulto),
  hembra('muleto', siempre),
  macho('macho_mular', adulto),
  macho('muleto', siempre),
];

/** Los cerdos con arete son de cría: primeriza hasta parir, y verraco el que no está castrado. */
const PORCINAS: readonly ReglaDeCategoria[] = [
  hembra('cerda', haParido),
  hembra('primeriza', siempre),
  macho('verraco', (e) => !e.animal.castrado),
];

/**
 * Las reglas de cada especie que se lleva por animal. Sin reglas, el dominio no propone nada y la categoría se
 * elige a mano.
 */
export const REGLAS_DE_CATEGORIA: Readonly<Partial<Record<Especie, readonly ReglaDeCategoria[]>>> = {
  bovino: BOVINAS,
  bubalino: BOVINAS,
  porcino: PORCINAS,
  ovino: OVINAS,
  caprino: CAPRINAS,
  equino: EQUINAS,
  asnal: ASNALES,
  mular: MULARES,
};
