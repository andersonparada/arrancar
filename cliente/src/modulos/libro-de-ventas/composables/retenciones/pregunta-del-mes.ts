import { TEXTOS_DEL_MES as textos } from '../../textos-del-mes-de-la-retencion';
import { etiquetaDePeriodo } from '../documentos/filtros-de-documentos';
import { nombreDelMes, primerDia, sinRepetir } from './mes-de-la-retencion';
import {
  destinosDe,
  filasDelMes,
  marcadaDe,
  motivoDelDestino,
  planesDe,
  salidaDeLaRegla,
  salidasPosibles,
  type EleccionDelMes,
  type EstadoDelMes,
} from './planes-del-mes';
import { bloqueoDe, encabezado, textoDeLaSalida, type Contexto } from './textos-de-las-salidas';

export interface OpcionDelMes {
  valor: Exclude<EleccionDelMes, 'otro'>;
  texto: string;
  deshabilitada: boolean;
}

/** Lo que la ventana pinta sobre el mes en que se restará. */
export interface PreguntaDelMes {
  texto: string;
  opciones: OpcionDelMes[];
  marcada: EleccionDelMes | null;
  notas: string[];
  motivo: { visible: boolean; obligatorio: boolean };
  /** Lo marcado cae en un mes declarado con el bloqueo encendido. */
  bloqueo: string | null;
  /** Algún mes declarado está bloqueado: se puede reabrir y volver a revisar. */
  hayBloqueados: boolean;
}

function contextoDe(estado: EstadoDelMes): Contexto | null {
  const filas = estado.impuesto === 'iva' ? filasDelMes(estado) : null;
  if (!filas || filas.length === 0) return null;
  const planes = planesDe(filas);
  const meses = filas.flatMap((fila) => [fila.deLaFactura ?? fila.deLaConstancia, fila.deLaConstancia]);
  return { estado, filas, planes, meses };
}

function notaDelOtroMes(contexto: Contexto, destinos: string[]): string[] {
  if (contexto.estado.eleccion !== 'otro') return [];
  const propios = [...contexto.planes.constancia, ...(contexto.planes.factura ?? [])];
  const [mes] = destinos;
  return mes && !propios.includes(mes) ? [textos.otroMes(nombreDelMes(mes, contexto.meses))] : [];
}

/** El aviso de la cartera (CXC-6): el documento es anterior al sistema y quizá ya se acreditó. */
const notasDeSaldoInicial = (contexto: Contexto, destinos: string[]): string[] =>
  contexto.filas.flatMap(({ retencion }, i) => {
    const fecha = retencion.fechaDelDocumento;
    if (retencion.origen !== 'saldo_inicial' || !fecha || destinos[i] === primerDia(fecha)) return [];
    return [textos.saldoInicial(`${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`)];
  });

function notasDe(contexto: Contexto, destinos: string[]): string[] {
  const declarados = contexto.estado.declarado?.declarados ?? [];
  const rectifica = declarados.some((d) => !d.bloquea && destinos.includes(d.periodo));
  const fueraDeLaConstancia = destinos.some((mes, i) => mes !== contexto.planes.constancia[i]);
  return sinRepetir([
    ...(rectifica ? [textos.mesesSiguientes] : []),
    ...(fueraDeLaConstancia ? [textos.declaracionSugerida] : []),
    ...notaDelOtroMes(contexto, destinos),
    ...notasDeSaldoInicial(contexto, destinos),
  ]);
}

function opcionesDe(contexto: Contexto): OpcionDelMes[] {
  const salidas = salidasPosibles(contexto.estado, contexto.planes);
  if (salidas.length < 2 && !contexto.estado.declarado) return [];
  return salidas.map((valor) => ({
    valor,
    texto: textoDeLaSalida(contexto, valor),
    deshabilitada: bloqueoDe(contexto, contexto.planes[valor] ?? []) !== null,
  }));
}

/** La pregunta del mes; `null` si no hay que decir nada (ISR o todavía sin fecha). */
export function preguntaDelMes(estado: EstadoDelMes): PreguntaDelMes | null {
  const contexto = contextoDe(estado);
  if (!contexto) return null;
  const destinos = destinosDe(estado, contexto.planes);
  const opciones = opcionesDe(contexto);
  return {
    texto: encabezado(contexto, opciones.length > 0),
    opciones,
    marcada: marcadaDe(estado, contexto.planes),
    notas: destinos ? notasDe(contexto, destinos) : [],
    motivo: motivoDelDestino(destinos, contexto.planes),
    bloqueo: destinos ? bloqueoDe(contexto, destinos) : null,
    hayBloqueados: estado.declarado?.declarados.some((declarado) => declarado.bloquea) ?? false,
  };
}

/** El mes de la factura más reciente: no se puede restar antes. */
export function primerMesPosible(estado: Pick<EstadoDelMes, 'retenciones'>): string {
  const fechas = estado.retenciones.flatMap((r) => (r.fechaDelDocumento ? [primerDia(r.fechaDelDocumento)] : []));
  return sinRepetir(fechas).at(-1) ?? '';
}

/** El motivo que queda al escoger: el sugerido entra si hace falta y se quita al volver a la regla. */
function motivoAlEscoger(estado: EstadoDelMes, contexto: Contexto, mes: string): string {
  const sugerido = textos.motivoSugerido(nombreDelMes(mes, contexto.meses));
  const pide = motivoDelDestino(destinosDe(estado, contexto.planes), contexto.planes).obligatorio;
  const actual = estado.motivoDelPeriodo;
  if (!pide) return actual === sugerido ? '' : actual;
  const reglaDeclarada = contexto.planes.regla?.includes(mes) ?? false;
  return actual || (reglaDeclarada ? sugerido : '');
}

/** Escoge una salida; con un mes declarado sugiere el motivo si no es la de la regla, y lo quita si vuelve. */
export function conEleccion<T extends EstadoDelMes>(estado: T, eleccion: EleccionDelMes | null): T {
  const siguiente = { ...estado, eleccion };
  const contexto = contextoDe(siguiente);
  const declarado = estado.declarado?.declarados[0];
  if (!contexto || !declarado) return siguiente;
  return { ...siguiente, motivoDelPeriodo: motivoAlEscoger(siguiente, contexto, declarado.periodo) };
}

function errorDelOtroMes(estado: EstadoDelMes): string | null {
  if (estado.eleccion !== 'otro') return null;
  if (!estado.periodo) return textos.escojaElMes;
  const minimo = primerMesPosible(estado);
  return `${estado.periodo}-01` < minimo ? textos.antesDeLaFactura(etiquetaDePeriodo(minimo)) : null;
}

function errorDeLaEleccion(pregunta: PreguntaDelMes): string | null {
  if (pregunta.bloqueo) return pregunta.bloqueo;
  return pregunta.opciones.length && !pregunta.marcada ? textos.elijaElMes : null;
}

/** Lo que falta para poder guardar, por campo. */
export function erroresDelMes(estado: EstadoDelMes): Record<string, string> {
  const pregunta = preguntaDelMes(estado);
  if (!pregunta) return {};
  const sinMotivo = pregunta.motivo.obligatorio && !estado.motivoDelPeriodo.trim();
  const posibles: Record<string, string | null> = {
    mesElegido: errorDeLaEleccion(pregunta),
    periodoDeAplicacion: errorDelOtroMes(estado),
    motivoDelPeriodo: sinMotivo ? textos.faltaMotivo : null,
  };
  return Object.fromEntries(Object.entries(posibles).filter((par): par is [string, string] => par[1] !== null));
}

/** La elección que hay que decirle al servidor: la de la regla no se dice si todavía no hay un mes declarado. */
function eleccionPorEnviar(estado: EstadoDelMes): Exclude<EleccionDelMes, 'regla'> | null {
  const contexto = contextoDe(estado);
  const { eleccion, declarado } = estado;
  if (!contexto || eleccion === 'regla') return null;
  const esLaRegla = salidaDeLaRegla(contexto.planes) === eleccion;
  return esLaRegla && !declarado ? null : eleccion;
}

/** Lo que se manda: sin cambios del usuario, nada (el servidor aplica la regla y pregunta si está declarado). */
export function mesPorEnviar(estado: EstadoDelMes) {
  const mesElegido = eleccionPorEnviar(estado);
  const motivo = estado.motivoDelPeriodo.trim();
  const seVe = preguntaDelMes(estado)?.motivo.visible ?? false;
  return {
    mesElegido,
    periodoDeAplicacion: mesElegido === 'otro' ? `${estado.periodo}-01` : null,
    motivoDelPeriodo: seVe && motivo ? motivo : null,
  };
}
