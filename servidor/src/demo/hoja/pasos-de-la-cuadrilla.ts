/** Cómo se anota en vivo el día de la cuadrilla, toque por toque, y lo que debe quedar antes de guardar. Puro. */
import { FIESTAS_DE_LA_FINCA, jornadaDe } from '../calendario.js';
import { CAJAS_DE_UN_CORTE } from '../finca/datos.js';
import { CAJAS_POR_CORTADOR, horasDeRiego } from '../finca/dias.js';
import { cortadores, type Propuesta } from './cuadrilla.js';

const JORNADA_ENTERA = 8;
const tarjetaEnTexto = (cuantos: number, labor: string, lote: string): string => `${cuantos} en ${labor} (${lote})`;

/** La pantalla propone las labores por hora sin horas; con menos de la jornada además pide el motivo. */
function pasosDeLasHoras({ tarjetas }: Propuesta, dia: string): string[] {
  const porHora = tarjetas.filter((una) => una.porHora).map(({ labor }) => labor);
  if (porHora.length === 0) return [];
  const horas = horasDeRiego(dia);
  const poner = `Toque «Poner las horas» y ponga ${horas} horas a ${porHora.join(' y a ')}.`;
  if (horas >= JORNADA_ENTERA) return [poner];
  return [
    poner,
    'Suba hasta arriba de la lista de personas: en «¿Por qué fue medio día?» elija «Se fue antes o así quedamos». Sin eso no deja guardar.',
  ];
}

/** Lo que la pantalla propone y lo que debe quedar antes de guardar. */
function comoQueda({ personas, tarjetas }: Propuesta, dia: string): string[] {
  const [tabaco, ...otras] = tarjetas;
  const cortan = cortadores().length;
  const propone = tarjetas.map((una) => tarjetaEnTexto(una.personas.length, una.labor, una.lote)).join(', ');
  const quedan = [
    tarjetaEnTexto(tabaco!.personas.length - cortan, tabaco!.labor, tabaco!.lote),
    ...otras.map((una) => tarjetaEnTexto(una.personas.length, una.labor, una.lote)),
    tarjetaEnTexto(cortan, 'Corte de papaya', 'P-1'),
  ];
  const completo = jornadaDe(dia, FIESTAS_DE_LA_FINCA) === 'completa';
  return [
    ...(completo ? [] : ['AVISO: hoy no es día completo de trabajo en el campo']),
    `Propone: ${personas} personas; ${propone}`,
    `Debe quedar: ${quedan.join(', ')}; ${CAJAS_DE_UN_CORTE} cajas`,
  ];
}

export interface PasosDeLaCuadrilla {
  pasos: string[];
  cifras: string[];
}

/** La primera labor propuesta es la del tabaco, de la que salen los del corte. */
export function pasosDeLaCuadrilla(propuesta: Propuesta, dia: string): PasosDeLaCuadrilla {
  const { tarjetas } = propuesta;
  const corte = cortadores();
  const [tabaco] = tarjetas;
  if (!tabaco) return { pasos: ['La pantalla no propone ninguna labor: se anota a mano.'], cifras: [] };
  const cajas = corte.map((nombre, i) => `${nombre} ${CAJAS_POR_CORTADOR[i]}`).join(', ');
  return {
    pasos: [
      `Toque la labor ${tabaco.labor} para abrirla, quite a ${corte.join(', ')} tocando su nombre, y toque «Listo».`,
      `Toque «Agregar labor», elija Corte de papaya · por caja (no la que dice por día); en «¿Dónde fue?» elija P-1. Ponga a esos cuatro, con sus cajas: ${cajas}. Toque «Listo».`,
      ...pasosDeLasHoras(propuesta, dia),
      'Toque «Guardar» (el botón dice además el día).',
    ],
    cifras: comoQueda(propuesta, dia),
  };
}
