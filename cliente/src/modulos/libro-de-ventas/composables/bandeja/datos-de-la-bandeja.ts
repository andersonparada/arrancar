import type { ClaseFiscal, TipoDeLinea } from '../../servicios/documentos.api';
import type {
  ConsultaDeDteEmitidos,
  DteEmitido,
  EstadoDeDte,
  EstadoDeDteEnLaSat,
} from '../../servicios/dte-emitidos.api';
import { FALTANTES } from '../../textos-de-la-bandeja';
import { esNotaDelDte, ivaConSigno, totalConSigno } from './criterio-de-registro';

/** Filas por página de la bandeja y por solicitud de registro (tope del servidor). */
export const FILAS_POR_PAGINA = 50;
export const FILAS_POR_REGISTRO = 100;
/** Filas por solicitud de completar y de descartar (tope del servidor). */
export const FILAS_POR_SOLICITUD = 500;
/** Lo máximo que entra en una ventana «Registrar»; el resto sigue marcado para la siguiente. */
export const MAXIMO_POR_REGISTRO = 500;

/** Lo que el usuario escoge para acotar la lista; vacío es «todos». */
export interface FiltrosDeLaBandeja {
  busqueda: string;
  tipoDte: string;
  desde: string;
  hasta: string;
  estadoSat: '' | EstadoDeDteEnLaSat;
}

export const filtrosDeLaBandejaVacios = (): FiltrosDeLaBandeja => ({
  busqueda: '',
  tipoDte: '',
  desde: '',
  hasta: '',
  estadoSat: '',
});

/** Cuántos filtros están puestos, para mostrar «Quitar filtros» solo cuando hace falta. */
export const cantidadDeFiltrosDeLaBandeja = (filtros: FiltrosDeLaBandeja): number =>
  Object.values(filtros).filter((valor) => valor.trim() !== '').length;

/** La consulta al servidor de una pestaña: lo vacío no filtra. */
export function consultaDeLaBandeja(
  estado: EstadoDeDte,
  filtros: FiltrosDeLaBandeja,
  pagina: number,
): ConsultaDeDteEmitidos {
  const { busqueda, tipoDte, desde, hasta, estadoSat } = filtros;
  return {
    estado,
    busqueda: busqueda.trim() || undefined,
    tipoDte: tipoDte || undefined,
    desde: desde || undefined,
    hasta: hasta || undefined,
    estadoSat: estadoSat || undefined,
    pagina,
    limite: FILAS_POR_PAGINA,
  };
}

/** Lo que valdría para la fila hoy: lo que el usuario completó y, si falta, lo que se propone. */
export interface ValoresDeLaFila {
  clienteId: string | null;
  conceptoDeIngresoId: string | null;
  tipoDeLinea: TipoDeLinea | null;
  claseFiscal: ClaseFiscal | null;
  destino: DteEmitido['borrador']['destino'];
}

/** Lo completado por el usuario y, si falta, lo propuesto. */
const elegir = <T>(completado: T | null, propuesto: T | null | undefined): T | null => completado ?? propuesto ?? null;

/**
 * La misma regla del servidor: si el usuario escogió el concepto, la propuesta ya no cuenta y el tipo es el que
 * puso o el del concepto (`tiposDeConcepto`, del catálogo); si no, lo completado o lo propuesto.
 */
function tipoDeLineaDe(
  { borrador, propuesta }: Pick<DteEmitido, 'borrador' | 'propuesta'>,
  tiposDeConcepto?: ReadonlyMap<string, TipoDeLinea>,
): TipoDeLinea | null {
  if (!borrador.conceptoDeIngresoId) return elegir(borrador.tipoDeLinea, propuesta?.tipoDeLinea);
  return borrador.tipoDeLinea ?? tiposDeConcepto?.get(borrador.conceptoDeIngresoId) ?? null;
}

export function valoresDeLaFila(
  fila: Pick<DteEmitido, 'borrador' | 'propuesta'>,
  tiposDeConcepto?: ReadonlyMap<string, TipoDeLinea>,
): ValoresDeLaFila {
  const { borrador, propuesta } = fila;
  return {
    clienteId: elegir(borrador.clienteId, propuesta?.clienteId),
    conceptoDeIngresoId: elegir(borrador.conceptoDeIngresoId, propuesta?.conceptoDeIngresoId),
    tipoDeLinea: tipoDeLineaDe(fila, tiposDeConcepto),
    claseFiscal: elegir(borrador.claseFiscal, propuesta?.claseFiscal),
    destino: borrador.destino,
  };
}

/** Un documento sin NIT del receptor que no es consumidor final: hay que escoger el cliente. */
const necesitaClienteEscogido = (fila: DteEmitido): boolean =>
  fila.tipoDeIdentificacion === 'cui' || fila.tipoDeIdentificacion === 'extranjero';

/** Lo que el usuario todavía debe decidir antes de registrar la fila; el servidor tiene la última palabra. */
export function faltantesDeLaFila(fila: DteEmitido): string[] {
  if (fila.estado !== 'pendiente') return [];
  const valores = valoresDeLaFila(fila);
  const faltan: [boolean, string][] = [
    [!valores.conceptoDeIngresoId, FALTANTES.concepto],
    [!valores.clienteId && necesitaClienteEscogido(fila), FALTANTES.cliente],
    [esNotaDelDte(fila.tipoDte) && !fila.borrador.documentoAfectadoId, FALTANTES.factura],
  ];
  return faltan.filter(([falta]) => falta).map(([, texto]) => texto);
}

/** Una fila pendiente de un NIT sin cliente: se crea al registrar, con lo que el usuario confirme. */
export const tieneClienteNuevo = (fila: DteEmitido): boolean =>
  fila.estado === 'pendiente' && fila.tipoDeIdentificacion === 'nit' && valoresDeLaFila(fila).clienteId === null;

export interface ClienteNuevo {
  nit: string;
  nombre: string;
  filas: number;
}

/** Los clientes que se crearán al registrar, uno por NIT, por nombre. */
export function clientesNuevos(filas: readonly DteEmitido[]): ClienteNuevo[] {
  const porNit = new Map<string, ClienteNuevo>();
  for (const fila of filas.filter(tieneClienteNuevo)) {
    const actual = porNit.get(fila.nitReceptor);
    porNit.set(fila.nitReceptor, {
      nit: fila.nitReceptor,
      nombre: actual?.nombre ?? fila.nombreReceptor,
      filas: (actual?.filas ?? 0) + 1,
    });
  }
  return [...porNit.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }));
}

/** Lo que el usuario debe saber antes de registrar lo marcado. */
export interface ResumenDeLaSeleccion {
  cantidad: number;
  total: string;
  iva: string;
  clientesNuevos: ClienteNuevo[];
  conFaltantes: number;
  anuladasEnLaSat: number;
}

export function resumenDeLaSeleccion(filas: readonly DteEmitido[]): ResumenDeLaSeleccion {
  const registrables = filas.filter(({ estadoSat }) => estadoSat !== 'anulado');
  return {
    cantidad: registrables.length,
    total: totalConSigno(registrables),
    iva: ivaConSigno(registrables),
    clientesNuevos: clientesNuevos(registrables),
    conFaltantes: registrables.filter((fila) => faltantesDeLaFila(fila).length > 0).length,
    anuladasEnLaSat: filas.length - registrables.length,
  };
}

/** Parte la lista en grupos del tamaño que acepta el servidor. */
export function enGrupos<T>(lista: readonly T[], tamano: number): T[][] {
  const grupos: T[][] = [];
  for (let desde = 0; desde < lista.length; desde += tamano) grupos.push(lista.slice(desde, desde + tamano));
  return grupos;
}

/** El título de una fila: «FACT A-123». */
export const tituloDeLaFila = ({ tipoDte, serie, numero }: Pick<DteEmitido, 'tipoDte' | 'serie' | 'numero'>): string =>
  `${tipoDte} ${serie ? `${serie}-` : ''}${numero}`;
