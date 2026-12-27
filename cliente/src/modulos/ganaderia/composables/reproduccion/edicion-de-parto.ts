import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { CriaDelParto, DatosDeParto, TipoDeParto } from '../../servicios/reproduccion.api';
import type { Sexo } from '../../servicios/animales.api';
import { pesoEscritoEnKilos, type UnidadDePeso } from '../animales/conversion-de-peso';
import { hoyEnIso } from '../animales/edicion-de-animal';
import type { HembraElegida } from './edicion-de-servicio';
import { SIN_SERVICIO, servicioDelParto, type HistoriaDeLaMadre } from './servicio-del-parto';
import { conErrores, enteroEscrito, errorDeFecha, type ResultadoDeEdicion } from './resultado-de-edicion';

/** Una cría viva tal como se escribe: el sexo se elige, lo demás es opcional. */
export interface EdicionDeCria {
  sexo: Sexo | null;
  arete: string;
  nombre: string;
  /** En la unidad de la empresa. */
  peso: string;
}

/** Lo que se escribe al registrar un parto. */
export interface EdicionDeParto {
  abierta: boolean;
  madre: HembraElegida | null;
  fecha: string;
  tipo: TipoDeParto;
  criasMuertas: string;
  crias: EdicionDeCria[];
  /** `null` mientras se traen los servicios y partos de la madre. */
  historia: HistoriaDeLaMadre | null;
  /** El servicio que la persona eligió; `null` si no ha tocado la propuesta. */
  servicioElegido: string | null;
}

export const criaNueva = (): EdicionDeCria => ({ sexo: null, arete: '', nombre: '', peso: '' });

export const partoCerrado = (): EdicionDeParto => ({
  abierta: false,
  madre: null,
  fecha: hoyEnIso(),
  tipo: 'normal',
  criasMuertas: '0',
  crias: [],
  historia: null,
  servicioElegido: null,
});

/** Un parto nuevo: de hoy, normal y con una cría para llenar (lo más común). */
export const partoNuevo = (madre: HembraElegida, hoy: string = hoyEnIso()): EdicionDeParto => ({
  ...partoCerrado(),
  abierta: true,
  madre,
  fecha: hoy,
  crias: [criaNueva()],
});

/** Un aborto o un nacido muerto no crea animales: no se piden crías vivas. */
export const permiteCriasVivas = (tipo: TipoDeParto): boolean => tipo !== 'aborto' && tipo !== 'nacido_muerto';

function criaParaEnviar(cria: EdicionDeCria, unidad: UnidadDePeso): CriaDelParto | null {
  if (!cria.sexo) return null;
  const kilos = cria.peso.trim() ? pesoEscritoEnKilos(cria.peso, unidad) : null;
  return {
    sexo: cria.sexo,
    arete: textoONulo(cria.arete),
    nombre: textoONulo(cria.nombre),
    pesoAlNacerKg: kilos === null ? null : kilos.toFixed(2),
  };
}

/** Los errores de cada cría, con su posición para que el campo los muestre (`crias.0.sexo`). */
function erroresDeLasCrias(crias: EdicionDeCria[], unidad: UnidadDePeso): Record<string, string> {
  const errores: Record<string, string> = {};
  crias.forEach((cria, indice) => {
    if (!cria.sexo) errores[`crias.${indice}.sexo`] = 'Elija si es macho o hembra.';
    if (cria.peso.trim() && pesoEscritoEnKilos(cria.peso, unidad) === null) {
      errores[`crias.${indice}.pesoAlNacerKg`] =
        'Escriba el peso como un número mayor que cero, con hasta 2 decimales o déjelo vacío.';
    }
  });
  return errores;
}

/** El parto no se manda sin saber de qué servicio viene: de él sale el padre de las crías (y si nacen mulas). */
function errorDelServicio({ historia, fecha, servicioElegido }: EdicionDeParto): string | null {
  if (!historia) return 'Todavía se están buscando los servicios de la madre; espere un momento.';
  if (servicioDelParto(historia, fecha, servicioElegido) !== null) return null;
  return 'La sirvieron machos distintos: elija de qué servicio viene el parto.';
}

function erroresDelParto(edicion: EdicionDeParto, unidad: UnidadDePeso, hoy: string): Record<string, string> {
  const errores: Record<string, string> = {};
  const fecha = errorDeFecha(edicion.fecha, hoy);
  if (fecha) errores.fecha = fecha;
  if (!edicion.madre) errores.madreId = 'Elija la madre.';
  const servicio = errorDelServicio(edicion);
  if (servicio) errores.servicioId = servicio;
  const muertas = enteroEscrito(edicion.criasMuertas);
  if (muertas !== null && Number.isNaN(muertas)) errores.criasMuertas = 'Escriba un número entero (0 si no hubo).';
  if (permiteCriasVivas(edicion.tipo)) Object.assign(errores, erroresDeLasCrias(edicion.crias, unidad));
  return errores;
}

function servicioParaEnviar({ historia, fecha, servicioElegido }: EdicionDeParto): string | null {
  const servicio = historia ? servicioDelParto(historia, fecha, servicioElegido) : null;
  return servicio === SIN_SERVICIO ? null : servicio;
}

/** Lo que se manda al registrar el parto (con los pesos en kilos), o los errores a mostrar. */
export function datosDeParto(
  edicion: EdicionDeParto,
  contexto: { clave: string; unidad: UnidadDePeso; hoy?: string },
): ResultadoDeEdicion<DatosDeParto> {
  const errores = erroresDelParto(edicion, contexto.unidad, contexto.hoy ?? hoyEnIso());
  if (Object.keys(errores).length || !edicion.madre) return conErrores(errores);
  const vivas = permiteCriasVivas(edicion.tipo) ? edicion.crias : [];
  return {
    datos: {
      madreId: edicion.madre.id,
      fecha: edicion.fecha,
      tipo: edicion.tipo,
      criasMuertas: enteroEscrito(edicion.criasMuertas) ?? 0,
      criasMomificadas: 0,
      servicioId: servicioParaEnviar(edicion),
      claveDeCaptura: contexto.clave,
      crias: vivas.flatMap((cria) => criaParaEnviar(cria, contexto.unidad) ?? []),
    },
  };
}

/** Cómo se dice lo que dejó el parto: «Parto registrado: 2 crías vivas, 1 nació muerta.» */
export function resumenDelParto(criasVivas: number, criasMuertas: number): string {
  const partes: string[] = [];
  if (criasVivas) partes.push(criasVivas === 1 ? '1 cría viva' : `${criasVivas} crías vivas`);
  if (criasMuertas) partes.push(criasMuertas === 1 ? '1 nació muerta' : `${criasMuertas} nacieron muertas`);
  return partes.length ? `Parto registrado: ${partes.join(', ')}.` : 'Parto registrado.';
}

/** Crías de caballo, burro y mula: se reconocen también por su nombre. */
const CRIAS_QUE_VALEN_CON_NOMBRE = ['potranca', 'potro', 'cria_de_burro', 'muleto'];

/** Lo que se agrega al aviso del parto por las crías que quedaron sin cómo reconocerlas; vacío si no falta nada. */
export function faltaDeAretes(
  crias: readonly { arete: string | null; nombre: string | null; categoria: string }[],
): string {
  const sinArete = crias.filter(
    (cria) => !cria.arete && !(cria.nombre && CRIAS_QUE_VALEN_CON_NOMBRE.includes(cria.categoria)),
  ).length;
  if (sinArete === 0) return '';
  return sinArete === 1 ? ' Falta ponerle arete a 1 cría.' : ` Faltan aretes a ${sinArete} crías.`;
}
