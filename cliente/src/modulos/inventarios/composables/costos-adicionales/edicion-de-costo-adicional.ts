import { textoONulo, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { BaseDeCostoAdicional, DatosDeCostoAdicional, Documento } from '../../servicios/documentos.api';
import type { LineaPorRecibir } from '../../servicios/recepciones.api';
import { esMontoValido } from '../compartido/cantidades';
import { fechaDeHoy } from '../compartido/fechas';
import { esNotaDeCredito } from '../recepciones/agrupar-lineas';
import { aCentavos, estadoDelReparto, faltaPorRepartir, partesDeLasElegidas } from './partes-a-mano';

export type OrigenDelCosto = 'linea' | 'soporte';

/** El costo adicional mientras se escribe. `partes` (clave: id del movimiento) solo cuenta con la base `manual`. */
export interface EdicionDeCostoAdicional {
  fecha: string;
  origen: OrigenDelCosto;
  lineaId: string | null;
  soporte: string;
  monto: string;
  base: BaseDeCostoAdicional;
  observaciones: string;
  elegidas: string[];
  partes: Record<string, string>;
}

/** Una entrada de una recepción vigente que puede recibir parte del costo. */
export interface EntradaARepartir {
  movimientoId: string;
  articuloNombre: string;
  articuloCodigo: string;
  loteCodigo: string | null;
  bodegaNombre: string | null;
  fecha: string;
  /** «Lácteos López · factura A-123»; nulo si no viene de una factura. */
  deLaFactura: string | null;
  /** Lo que entró, en la unidad base. */
  cantidad: string;
  unidadBaseNombre: string;
  /** Nulo sin el permiso de costos. */
  costoTotal: string | null;
  /** Es un renglón del saldo inicial y no una recepción. */
  deSaldoInicial?: boolean;
}

/** Sin el Libro de compras no hay líneas de factura que elegir: el costo se respalda con otro documento. */
export const costoAdicionalNuevo = (hoy: string = fechaDeHoy(), conLibro = true): EdicionDeCostoAdicional => ({
  fecha: hoy,
  origen: conLibro ? 'linea' : 'soporte',
  lineaId: null,
  soporte: '',
  monto: '',
  base: 'valor',
  observaciones: '',
  elegidas: [],
  partes: {},
});

/** Las entradas de las recepciones vigentes, de la más reciente a la más antigua. */
export function entradasARepartir(recepciones: Documento[]): EntradaARepartir[] {
  return recepciones
    .filter((recepcion) => recepcion.estado === 'vigente')
    .flatMap((recepcion) =>
      recepcion.renglones.map((renglon) => ({
        movimientoId: renglon.movimientoId,
        articuloNombre: renglon.articuloNombre,
        articuloCodigo: renglon.articuloCodigo,
        loteCodigo: renglon.loteCodigo,
        bodegaNombre: recepcion.bodegaNombre,
        fecha: recepcion.fecha,
        deLaFactura: recepcion.compra
          ? `${recepcion.compra.proveedorNombre} · factura ${recepcion.compra.numero}`
          : null,
        cantidad: renglon.cantidad,
        unidadBaseNombre: renglon.unidadBaseNombre,
        costoTotal: renglon.costoTotal,
        deSaldoInicial: recepcion.clase === 'saldo_inicial',
      })),
    )
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || a.articuloNombre.localeCompare(b.articuloNombre, 'es'));
}

const sinTildes = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Las entradas cuyo artículo, código, lote o bodega contienen lo escrito (sin tildes ni mayúsculas). */
export function filtrarEntradas(entradas: EntradaARepartir[], busqueda: string): EntradaARepartir[] {
  const buscado = sinTildes(busqueda.trim());
  if (!buscado) return entradas;
  return entradas.filter((entrada) => {
    const texto = [
      entrada.articuloNombre,
      entrada.articuloCodigo,
      entrada.deLaFactura,
      entrada.loteCodigo,
      entrada.bodegaNombre,
    ].join(' ');
    return sinTildes(texto).includes(buscado);
  });
}

export const AVISO_DE_FLETE_SOBRE_SALDOS = 'Confirme que el saldo inicial no traía ya este flete.';

/** Hay algún renglón del saldo inicial entre los marcados. */
export const eligeSaldoInicial = (entradas: EntradaARepartir[], elegidas: string[]): boolean =>
  entradas.some((entrada) => entrada.deSaldoInicial && elegidas.includes(entrada.movimientoId));

/** Las líneas de factura con algo pendiente, ordenadas por documento: de ahí puede salir un flete o un seguro. */
export function opcionesDeLineas(lineas: LineaPorRecibir[]): OpcionDeRegistro[] {
  const opciones = lineas
    .filter((linea) => !esNotaDeCredito(linea) && Number(linea.pendiente) > 0)
    .map((linea) => ({
      valor: linea.lineaId as string | null,
      texto: `${linea.documento} · línea ${linea.numeroDeLinea} · ${linea.conceptoNombre} · pendiente ${formatearMonto(linea.pendiente)}`,
    }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
  return [{ valor: null, texto: 'Elija la línea de la factura' }, ...opciones];
}

export const datosDeCostoAdicional = (edicion: EdicionDeCostoAdicional): DatosDeCostoAdicional => ({
  fecha: edicion.fecha,
  lineaId: edicion.origen === 'linea' ? edicion.lineaId : null,
  soporte: edicion.origen === 'soporte' ? textoONulo(edicion.soporte) : null,
  monto: String(edicion.monto ?? '').trim(),
  base: edicion.base,
  observaciones: textoONulo(edicion.observaciones),
  entradas: edicion.elegidas.map((movimientoDeEntradaId) => ({
    movimientoDeEntradaId,
    parte: edicion.base === 'manual' ? String(edicion.partes[movimientoDeEntradaId] ?? '').trim() : null,
  })),
});

function erroresDelOrigen(edicion: EdicionDeCostoAdicional): Record<string, string> {
  if (edicion.origen === 'linea' && !edicion.lineaId) {
    return { lineaId: 'Elija la línea de la factura que respalda el costo, o cambie a «Otro documento».' };
  }
  if (edicion.origen === 'soporte' && !edicion.soporte.trim()) {
    return { soporte: 'Escriba el documento que lo respalda, por ejemplo «DUCA 26-0000123».' };
  }
  return {};
}

function erroresDelReparto(edicion: EdicionDeCostoAdicional): Record<string, string> {
  if (!edicion.elegidas.length) return { entradas: 'Marque al menos una entrada que reciba el costo.' };
  if (edicion.base !== 'manual') return {};
  const partes = partesDeLasElegidas(edicion);
  if (partes.some((parte) => !esMontoValido(parte) || aCentavos(parte) <= 0)) {
    return { entradas: 'Escriba la parte de cada entrada marcada, mayor que cero y con hasta 2 decimales.' };
  }
  if (esMontoValido(edicion.monto) && faltaPorRepartir(edicion) !== 0) {
    return { entradas: `Las partes deben sumar ${formatearMonto(edicion.monto)}. ${estadoDelReparto(edicion)}` };
  }
  return {};
}

/** Lo que falta o está mal antes de enviar; el servidor decide lo demás (meses cerrados, límite de la línea, peso). */
export function erroresDeCostoAdicional(edicion: EdicionDeCostoAdicional): Record<string, string> {
  const errores: Record<string, string> = { ...erroresDelOrigen(edicion), ...erroresDelReparto(edicion) };
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha del costo adicional.';
  if (!esMontoValido(edicion.monto) || aCentavos(edicion.monto) <= 0) {
    errores.monto = 'Escriba el monto del costo, mayor que cero y con hasta 2 decimales.';
  }
  return errores;
}

export const TEXTOS_DE_BASE_DEL_COSTO: Record<BaseDeCostoAdicional, { titulo: string; ayuda: string }> = {
  valor: {
    titulo: 'Según el valor',
    ayuda: 'Cada entrada recibe en proporción a lo que costó. Lo más usado para un flete.',
  },
  cantidad: { titulo: 'Según la cantidad', ayuda: 'Cada entrada recibe en proporción a lo que entró.' },
  peso: {
    titulo: 'Según el peso',
    ayuda: 'Cada entrada recibe en proporción a su peso en kilos. Los artículos deben tener su peso por unidad.',
  },
  manual: { titulo: 'A mano', ayuda: 'Usted escribe lo que le toca a cada entrada; deben sumar el monto.' },
};

/** Lo que va a pasar, para confirmarlo. */
export function resumenDeCostoAdicional(edicion: EdicionDeCostoAdicional): string {
  const n = edicion.elegidas.length;
  const entradas = n === 1 ? '1 entrada' : `${n} entradas`;
  const base = TEXTOS_DE_BASE_DEL_COSTO[edicion.base].titulo.toLowerCase();
  const origen =
    edicion.origen === 'linea'
      ? 'La línea de la factura queda aplicada por ese monto.'
      : `Soporte: ${edicion.soporte.trim()}.`;
  return `El ${formatearFecha(edicion.fecha)} se sumarán ${formatearMonto(edicion.monto)} al costo de ${entradas} (${base}). Lo que todavía hay en existencia sube de valor y lo que ya salió va a resultados. No mueve cantidades. ${origen} Si el mes sigue abierto, podrá anularlo con un motivo.`;
}
