import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  CausaDeAjuste,
  DatosDeAjuste,
  LineaDeAjusteSolicitada,
  CausaDeFaltante,
  CausaDeSobrante,
} from '../../servicios/ajustes.api';
import { esCantidadPositiva, esMontoValido } from '../compartido/cantidades';
import { fechaDeHoy } from '../compartido/fechas';

export type TipoDeLinea = 'faltante' | 'sobrante';

/** Las causas que se ofrecen según falte o sobre: el servidor exige que la causa concuerde con el signo. */
export const CAUSAS_DE_FALTANTE: readonly CausaDeFaltante[] = [
  'perecedero_o_vencimiento',
  'caso_fortuito',
  'robo_o_hurto',
  'sin_causa_exceptuada',
];
export const CAUSAS_DE_SOBRANTE: readonly CausaDeSobrante[] = ['sobrante', 'error_de_registro'];

/** Una línea del ajuste mientras se escribe: la cantidad va en positivo y el tipo dice si falta o sobra. */
export interface EdicionDeLineaDeAjuste {
  clave: number;
  articuloId: string | null;
  loteId: string | null;
  tipo: TipoDeLinea;
  cantidad: string;
  /** `null` es la unidad base del artículo. */
  unidadId: string | null;
  causa: CausaDeAjuste | null;
  movimientoDeOrigenId: string | null;
  soporteNumero: string;
  costoTotal: string;
  observacion: string;
  /** Lo que contestó el servidor sobre el costo de un sobrante; sin respuesta todavía, no se pide. */
  referenciaDeCosto?: 'hay' | 'no_hay';
}

export interface EdicionDeAjuste {
  fecha: string;
  bodegaId: string | null;
  observaciones: string;
  lineas: EdicionDeLineaDeAjuste[];
}

let siguienteClave = 1;

export const lineaDeAjusteNueva = (): EdicionDeLineaDeAjuste => ({
  clave: siguienteClave++,
  articuloId: null,
  loteId: null,
  tipo: 'faltante',
  cantidad: '',
  unidadId: null,
  causa: null,
  movimientoDeOrigenId: null,
  soporteNumero: '',
  costoTotal: '',
  observacion: '',
});

export const ajusteNuevo = (hoy: string = fechaDeHoy()): EdicionDeAjuste => ({
  fecha: hoy,
  bodegaId: null,
  observaciones: '',
  lineas: [lineaDeAjusteNueva()],
});

export const causasDelTipo = (tipo: TipoDeLinea): readonly CausaDeAjuste[] =>
  tipo === 'faltante' ? CAUSAS_DE_FALTANTE : CAUSAS_DE_SOBRANTE;

/**
 * Cambia lo que falta o sobra en la línea: la causa que ya no corresponde se quita y la salida que corrigía también
 * (solo el error de registro la lleva).
 */
export function cambiarTipoDeLinea(linea: EdicionDeLineaDeAjuste, tipo: TipoDeLinea): void {
  linea.tipo = tipo;
  if (linea.causa && !causasDelTipo(tipo).includes(linea.causa)) linea.causa = null;
  quitarLoQueNoAplica(linea);
}

/** Lo que solo vale con cierta causa se limpia al cambiarla, para no mandar datos que el servidor rechazaría. */
export function quitarLoQueNoAplica(linea: EdicionDeLineaDeAjuste): void {
  if (linea.causa !== 'error_de_registro') linea.movimientoDeOrigenId = null;
  if (linea.causa !== 'sobrante') linea.costoTotal = '';
  if (linea.tipo === 'sobrante') linea.soporteNumero = '';
}

/** La cantidad con su signo: negativa si falta, positiva si sobra. */
export const cantidadConSigno = (linea: Pick<EdicionDeLineaDeAjuste, 'tipo' | 'cantidad'>): string => {
  const texto = String(linea.cantidad).trim();
  return linea.tipo === 'faltante' ? `-${texto}` : texto;
};

function lineaSolicitada(linea: EdicionDeLineaDeAjuste): LineaDeAjusteSolicitada {
  return {
    articuloId: linea.articuloId ?? '',
    loteId: linea.loteId,
    cantidad: cantidadConSigno(linea),
    unidadId: linea.unidadId,
    causa: linea.causa ?? ('' as CausaDeAjuste),
    movimientoDeOrigenId: linea.movimientoDeOrigenId,
    soporteNumero: textoONulo(linea.soporteNumero),
    costoTotal: textoONulo(linea.costoTotal),
    observacion: textoONulo(linea.observacion),
  };
}

/** Lo que se manda; lo no elegido viaja vacío y el servidor dice qué falta. */
export const datosDeAjuste = (edicion: EdicionDeAjuste): DatosDeAjuste => ({
  fecha: edicion.fecha,
  bodegaId: edicion.bodegaId ?? '',
  observaciones: textoONulo(edicion.observaciones),
  lineas: edicion.lineas.map(lineaSolicitada),
});

function erroresDeLinea(linea: EdicionDeLineaDeAjuste, indice: number): Record<string, string> {
  const errores: Record<string, string> = {};
  const clave = (campo: string) => `lineas.${indice}.${campo}`;
  if (!linea.articuloId) errores[clave('articuloId')] = 'Elija el artículo.';
  if (!esCantidadPositiva(linea.cantidad)) {
    errores[clave('cantidad')] = 'Escriba una cantidad mayor que cero, con hasta 4 decimales.';
  }
  if (!linea.causa) errores[clave('causa')] = 'Elija la causa: de ella depende el tratamiento del IVA.';
  if (linea.causa === 'error_de_registro' && !linea.movimientoDeOrigenId) {
    errores[clave('movimientoDeOrigenId')] = 'Elija la salida que se registró de más y que este ajuste corrige.';
  }
  const costo = linea.costoTotal.trim();
  if (costo && !esMontoValido(costo)) {
    errores[clave('costoTotal')] = 'Escriba el costo total con hasta 2 decimales, por ejemplo 125.50.';
  }
  return errores;
}

/** Lo que falta en el formulario, con el mensaje que dice qué hacer; las reglas de negocio las decide el servidor. */
export function erroresDeAjuste(edicion: EdicionDeAjuste): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha en que se descubrió o ocurrió la diferencia.';
  if (!edicion.bodegaId) errores.bodegaId = 'Elija la bodega donde está la diferencia.';
  if (!edicion.lineas.length) errores.lineas = 'Agregue al menos un artículo con su diferencia.';
  edicion.lineas.forEach((linea, indice) => Object.assign(errores, erroresDeLinea(linea, indice)));
  return errores;
}
