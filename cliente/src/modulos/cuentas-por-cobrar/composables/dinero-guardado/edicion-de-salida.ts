import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { SolicitudDeSalida, TipoDeComprobante } from '../../servicios/tipos-de-dinero-guardado';
import { DESTINOS_QUE_SE_ESCOGEN } from '../../textos-de-dinero-guardado';

export type DestinoEscogido = keyof typeof DESTINOS_QUE_SE_ESCOGEN;

export interface EdicionDeSalida {
  destino: DestinoEscogido;
  efectivo: string;
  entregadoA: string;
  /** Vacío es hoy. */
  fecha: string;
  motivo: string;
  banco: string;
  cuenta: string;
  boleta: string;
  conceptoId: string | null;
  tipoDeComprobante: TipoDeComprobante;
  numeroDeComprobante: string;
}

export const edicionDeSalida = (): EdicionDeSalida => ({
  destino: 'gasto',
  efectivo: '',
  entregadoA: '',
  fecha: '',
  motivo: '',
  banco: '',
  cuenta: '',
  boleta: '',
  conceptoId: null,
  tipoDeComprobante: 'recibo',
  numeroDeComprobante: '',
});

/** Con los módulos de la empresa: «Al banco» solo se anota aquí cuando no hay Bancos, donde se deposita. */
export const destinosDisponibles = (conBancos: boolean): DestinoEscogido[] =>
  (Object.keys(DESTINOS_QUE_SE_ESCOGEN) as DestinoEscogido[]).filter((destino) => !conBancos || destino !== 'banco');

export function pideMotivo({ destino, tipoDeComprobante, fecha }: EdicionDeSalida, hoy: string): boolean {
  if (destino === 'dueno' || destino === 'otro') return true;
  if (destino === 'gasto' && tipoDeComprobante === 'ninguno') return true;
  return fecha !== '' && fecha < hoy;
}

const falta = (valor: string | null, mensaje: string): string | false => !valor?.trim() && mensaje;

function faltantesDelDestino(edicion: EdicionDeSalida): Record<string, string | false> {
  const { destino, banco, cuenta, boleta, conceptoId, tipoDeComprobante, numeroDeComprobante } = edicion;
  if (destino === 'banco') {
    return {
      banco: falta(banco, 'Escriba el banco.'),
      cuenta: falta(cuenta, 'Escriba el número de cuenta de la boleta.'),
      boleta: falta(boleta, 'Escriba el número de la boleta.'),
    };
  }
  if (destino !== 'gasto') return {};
  const sinPapel = tipoDeComprobante === 'ninguno';
  return {
    conceptoId: falta(conceptoId, 'Elija en qué se gastó.'),
    numeroDeComprobante: !sinPapel && falta(numeroDeComprobante, 'Escriba el número del comprobante.'),
  };
}

/** Lo que falta antes de enviar; el saldo y las fechas los revisa el servidor. */
export function erroresDeSalida(edicion: EdicionDeSalida, hoy: string): Record<string, string> {
  const centavos = aCentavos(edicion.efectivo);
  const todos = {
    efectivo: (centavos === null || centavos <= 0) && 'Escriba cuánto salió, mayor que cero.',
    entregadoA: !edicion.entregadoA.trim() && 'Escriba a quién se le dio.',
    motivo: pideMotivo(edicion, hoy) && !edicion.motivo.trim() && 'Escriba el motivo.',
    fecha: edicion.fecha > hoy && 'La fecha no puede ser futura.',
    ...faltantesDelDestino(edicion),
  };
  return Object.fromEntries(Object.entries(todos).filter((par): par is [string, string] => Boolean(par[1])));
}

const soloEscritos = <Campos extends Record<string, string>>(campos: Campos): Partial<Campos> =>
  Object.fromEntries(
    Object.entries(campos).flatMap(([clave, valor]) => (valor.trim() ? [[clave, valor.trim()]] : [])),
  ) as Partial<Campos>;

function datosDelDestino(edicion: EdicionDeSalida): Partial<SolicitudDeSalida> {
  const { destino, banco, cuenta, boleta, conceptoId, tipoDeComprobante, numeroDeComprobante } = edicion;
  if (destino === 'banco') return soloEscritos({ banco, cuenta, boleta });
  if (destino !== 'gasto') return {};
  const numero = tipoDeComprobante === 'ninguno' ? '' : numeroDeComprobante;
  return { conceptoId: conceptoId ?? '', tipoDeComprobante, ...soloEscritos({ numeroDeComprobante: numero }) };
}

export function solicitudDeSalida(edicion: EdicionDeSalida, clave: string): SolicitudDeSalida {
  const { destino, efectivo, entregadoA, fecha, motivo } = edicion;
  return {
    destino,
    efectivo: centavosATexto(aCentavos(efectivo) ?? 0),
    entregadoA: entregadoA.trim(),
    ...soloEscritos({ fecha, motivo }),
    ...datosDelDestino(edicion),
    claveDeIdempotencia: clave,
  };
}

/** Lo que se le muestra a la persona antes de guardar. */
export function resumenDeSalida(edicion: EdicionDeSalida, concepto: string | null): string {
  const destino = DESTINOS_QUE_SE_ESCOGEN[edicion.destino].toLowerCase();
  const enQue = edicion.destino === 'gasto' && concepto ? ` (${concepto})` : '';
  const cuando = edicion.fecha ? `con fecha ${formatearFecha(edicion.fecha)}` : 'con fecha de hoy';
  const monto = formatearMonto(centavosATexto(aCentavos(edicion.efectivo) ?? 0));
  return `Salen ${monto} del dinero guardado: ${destino}${enQue}.\nSe le dio a ${edicion.entregadoA.trim()}, ${cuando}.`;
}
