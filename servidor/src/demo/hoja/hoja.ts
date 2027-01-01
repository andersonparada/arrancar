/**
 * La hoja para la reunión: las cifras que cita cada guion, leídas de la demo ya cargada, con los usuarios y qué abrir
 * en cada minuto. Solo lee; a la contadora le cambia la empresa activa.
 */
import type { CalendarioDeLaDemo } from '../calendario.js';
import type { SesionesDeDemo } from '../cliente.js';
import { DUENO_DE_LA_CARNICERIA } from '../carniceria/datos.js';
import { DUENO_DEL_COMERCIO } from '../comercio/datos.js';
import { DUENA_DE_LA_FINCA } from '../finca/datos.js';
import { CONTADORA } from '../oficina/datos.js';
import { DUENA_DE_LA_QUESERIA } from '../queseria/datos.js';
import { enPaso } from '../paso.js';
import { seccionDeLaCarniceria } from './carniceria.js';
import { seccionDelComercio } from './comercio.js';
import { seccionDeLaFinca } from './finca.js';
import { seccionDeLaOficina } from './oficina.js';
import { seccionDeLaQueseria } from './queseria.js';
import { hojaEnTexto, type SeccionDeLaHoja } from './seccion.js';

const SECCIONES = [
  ['finca', DUENA_DE_LA_FINCA, seccionDeLaFinca],
  ['comercio', DUENO_DEL_COMERCIO, seccionDelComercio],
  ['oficina', CONTADORA, seccionDeLaOficina],
] as const;

/** Solo con `--carniceria`, detrás de la quesería. */
const DE_LA_CARNICERIA = ['carniceria', DUENO_DE_LA_CARNICERIA, seccionDeLaCarniceria] as const;

/** Solo con `--queseria`. */
const DE_LA_QUESERIA = ['queseria', DUENA_DE_LA_QUESERIA, seccionDeLaQueseria] as const;

export const seccionesDeLaHoja = ({ conQueseria, conCarniceria }: CalendarioDeLaDemo) => [
  ...SECCIONES,
  ...(conQueseria ? [DE_LA_QUESERIA] : []),
  ...(conCarniceria ? [DE_LA_CARNICERIA] : []),
];

export async function armarHoja(sesiones: SesionesDeDemo, calendario: CalendarioDeLaDemo): Promise<string> {
  const secciones: SeccionDeLaHoja[] = [];
  for (const [nombre, usuario, armar] of seccionesDeLaHoja(calendario)) {
    const cliente = await sesiones.de(usuario);
    secciones.push(await enPaso(nombre, 'hoja de la reunión', () => armar(cliente, calendario, sesiones)));
  }
  return hojaEnTexto(calendario, secciones);
}
