import { centavosDeMonto, errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type {
  AnticipoSolicitado,
  FormaDeCobro,
  MedioDeCobro,
  NaturalezaDeAnticipo,
  ReglaDeRetencionInformada,
  RetencionNuevaSolicitada,
  RetencionPorDescontar,
  SolicitudDeCobro,
} from '../../servicios/tipos-de-cobros';
import type { ClaseDeRecibo } from '../../servicios/tipos-de-pagos-en-caja';

/** Una retención que el cliente practicó y que se informa al cobrar; los montos se escriben como texto. */
export interface RetencionNuevaEditada {
  cargoId: string | null;
  regla: ReglaDeRetencionInformada | null;
  base: string;
  monto: string;
  motivo: string;
}

/** Lo que se escribe de un anticipo, igual en la oficina y en la caja. */
export interface CamposDelAnticipo {
  naturaleza: NaturalezaDeAnticipo | null;
  referenciaDeContrato: string;
  fechaPactada: string;
  autorizacionDelRecibo: string;
  serieDelRecibo: string;
  numeroDelRecibo: string;
}

/** Lo que el usuario escribe en «Cobrar». Los montos son texto: el servidor valida y avisa por campo. */
export interface EdicionDeCobro extends CamposDelAnticipo {
  clienteId: string | null;
  forma: FormaDeCobro;
  medio: MedioDeCobro | null;
  fecha: string;
  /** Vacío significa «lo mismo que se aplica a las facturas». */
  monto: string;
  cuentaBancariaId: string | null;
  referencia: string;
  bancoDelCheque: string;
  /** Lo que se cobra a cada cargo (por id del cargo); solo están los que se marcaron. */
  aplicado: Record<string, string>;
  /** Los cargos cuyo monto puso el sistema («Todo», la casilla o «Repartir»): siguen a la retención. */
  automaticos: string[];
  retencionesElegidas: string[];
  /** De qué saldo inicial es cada retención que no trae documento (por id de la retención). */
  cargosDeRetencion: Record<string, string | null>;
  /** Los cargos cuyo pequeño faltante se perdona como diferencia menor. */
  perdonadas: string[];
  retencionesNuevas: RetencionNuevaEditada[];
  /** Con qué recibo queda un anticipo; el servidor la exige. */
  claseDelSaldo: ClaseDeRecibo | null;
}

export function edicionInicialDeCobro(clienteId: string | null = null): EdicionDeCobro {
  return {
    clienteId,
    forma: 'deposito',
    medio: null,
    fecha: '',
    monto: '',
    cuentaBancariaId: null,
    referencia: '',
    bancoDelCheque: '',
    aplicado: {},
    automaticos: [],
    retencionesElegidas: [],
    cargosDeRetencion: {},
    retencionesNuevas: [],
    claseDelSaldo: null,
    perdonadas: [],
    naturaleza: null,
    referenciaDeContrato: '',
    fechaPactada: '',
    autorizacionDelRecibo: '',
    serieDelRecibo: '',
    numeroDelRecibo: '',
  };
}

export function retencionNuevaVacia(cargoId: string | null = null): RetencionNuevaEditada {
  return { cargoId, regla: null, base: '', monto: '', motivo: '' };
}

/** Lo que el cobro reparte, en centavos; lo que no se pueda leer como importe cuenta cero. */
export interface ResumenDelCobro {
  recibidoCentavos: number;
  aplicadoCentavos: number;
  retenidoCentavos: number;
  /** Lo recibido que no se aplica a ninguna factura. */
  aFavorCentavos: number;
  /** Dinero recibido sin factura que cubrir: el servidor lo trata como anticipo. */
  esAnticipo: boolean;
  /** Se aplica más de lo que se recibió. */
  aplicaDeMas: boolean;
  /** Algún monto está mal escrito: las cifras no sirven y no se muestran. */
  malEscrito: boolean;
}

/** El monto recibido o alguno de los que cubren facturas no se puede leer tal como está escrito. */
const hayMontoMalo = (edicion: EdicionDeCobro): boolean =>
  [edicion.monto, ...Object.values(edicion.aplicado)].some((monto) => errorDeMonto(monto) !== null);

/** Para sumar y mostrar: lo mal escrito no suma (se explica bajo su campo y no se envía). */
const centavosDe = (texto: string): number => centavosDeMonto(texto) ?? 0;

/** Un anticipo sin facturas ni retenciones: no hay de dónde deducir el recibo y hay que elegirlo (§24.8-I). */
export const pideClaseDelAnticipo = (edicion: EdicionDeCobro, resumen: ResumenDelCobro): boolean =>
  resumen.esAnticipo && edicion.retencionesElegidas.length + edicion.retencionesNuevas.length === 0;

const sumar = (montos: string[]): number => montos.reduce((total, monto) => total + centavosDe(monto), 0);

/** Cuántos cargos tienen un monto escrito mayor que cero. */
export const cargosConMonto = (edicion: EdicionDeCobro): string[] =>
  Object.entries(edicion.aplicado)
    .filter(([, monto]) => centavosDe(monto) > 0)
    .map(([cargoId]) => cargoId);

/** Solo retenciones: no hay dinero recibido ni, por tanto, anticipo ni exceso. */
const SIN_DINERO = {
  recibidoCentavos: 0,
  aFavorCentavos: 0,
  esAnticipo: false,
  aplicaDeMas: false,
  malEscrito: false,
};

export function resumenDelCobro(edicion: EdicionDeCobro, disponibles: RetencionPorDescontar[] = []): ResumenDelCobro {
  const sinDinero = edicion.forma === 'solo_retenciones';
  const aplicadoCentavos = sinDinero ? 0 : sumar(cargosConMonto(edicion).map((id) => edicion.aplicado[id]!));
  const elegidas = disponibles.filter(({ id }) => edicion.retencionesElegidas.includes(id));
  const retenidoCentavos = sumar([...edicion.retencionesNuevas, ...elegidas].map(({ monto }) => monto));
  if (sinDinero) return { ...SIN_DINERO, aplicadoCentavos, retenidoCentavos };
  const recibidoCentavos = edicion.monto.trim() === '' ? aplicadoCentavos : centavosDe(edicion.monto);
  return {
    recibidoCentavos,
    aplicadoCentavos,
    retenidoCentavos,
    aFavorCentavos: Math.max(recibidoCentavos - aplicadoCentavos, 0),
    // Con un «cubre» mal escrito no se sabe si el dinero cubre facturas: no se pide decir de qué es un anticipo.
    esAnticipo: !hayMontoMalo(edicion) && recibidoCentavos > 0 && aplicadoCentavos === 0,
    aplicaDeMas: aplicadoCentavos > recibidoCentavos,
    malEscrito: hayMontoMalo(edicion),
  };
}

/** Un cargo con lo que todavía debe, para repartir. */
export interface SaldoDeCargo {
  id: string;
  fechaEmision: string;
  saldo: string;
}

/**
 * Reparte `centavos` entre los cargos empezando por el más viejo, sin pasar el saldo de ninguno. Solo ayuda a llenar
 * los montos: el servidor valida el reparto.
 */
export function aplicarAlMasViejo(cargos: SaldoDeCargo[], centavos: number): Record<string, string> {
  const ordenados = [...cargos].sort((a, b) => a.fechaEmision.localeCompare(b.fechaEmision));
  const reparto: Record<string, string> = {};
  let restante = centavos;
  for (const cargo of ordenados) {
    if (restante <= 0) break;
    const parte = Math.min(restante, centavosDe(cargo.saldo));
    if (parte > 0) reparto[cargo.id] = centavosATexto(parte);
    restante -= parte;
  }
  return reparto;
}

export function anticipoDe(edicion: CamposDelAnticipo): AnticipoSolicitado | undefined {
  if (!edicion.naturaleza) return undefined;
  const anticipo: AnticipoSolicitado = { naturaleza: edicion.naturaleza };
  const textos = {
    referenciaDeContrato: textoONulo(edicion.referenciaDeContrato),
    fechaPactadaDePrestacion: textoONulo(edicion.fechaPactada),
    autorizacionFel: textoONulo(edicion.autorizacionDelRecibo),
    serie: textoONulo(edicion.serieDelRecibo),
    numero: textoONulo(edicion.numeroDelRecibo),
  };
  for (const [campo, valor] of Object.entries(textos)) {
    if (valor !== null) (anticipo as unknown as Record<string, string>)[campo] = valor;
  }
  return anticipo;
}

function retencionSolicitada(retencion: RetencionNuevaEditada): RetencionNuevaSolicitada {
  return {
    cargoId: retencion.cargoId ?? '',
    regla: retencion.regla ?? ('' as ReglaDeRetencionInformada),
    base: retencion.base.trim(),
    monto: retencion.monto.trim(),
    ...(textoONulo(retencion.motivo) ? { motivo: retencion.motivo.trim() } : {}),
  };
}

/** Lo que se manda al servidor: nada de lo que quedó vacío ni lo que no corresponde a la forma elegida. */
export function solicitudDeCobro(edicion: EdicionDeCobro): SolicitudDeCobro {
  const conDinero = edicion.forma !== 'solo_retenciones';
  const solicitud: SolicitudDeCobro = {
    clienteId: edicion.clienteId ?? '',
    forma: edicion.forma,
    aplicaciones: (conDinero ? cargosConMonto(edicion) : []).map((cargoId) => ({
      cargoId,
      monto: edicion.aplicado[cargoId]!.trim(),
    })),
    retenciones: edicion.retencionesElegidas.map((retencionId) => {
      const cargoId = edicion.cargosDeRetencion[retencionId];
      return cargoId ? { retencionId, cargoId } : { retencionId };
    }),
    retencionesNuevas: edicion.retencionesNuevas.map(retencionSolicitada),
  };
  if (edicion.fecha) solicitud.fecha = edicion.fecha;
  if (!conDinero) return solicitud;
  const resumen = resumenDelCobro(edicion);
  return {
    ...solicitud,
    ...datosDelDinero(edicion, resumen.recibidoCentavos),
    ...datosDelAnticipo(edicion, resumen),
  };
}

/** Lo que acompaña a un dinero sin facturas: de qué es y, si no se puede deducir, con qué recibo queda. */
function datosDelAnticipo(edicion: EdicionDeCobro, resumen: ResumenDelCobro): Partial<SolicitudDeCobro> {
  const anticipo = resumen.esAnticipo ? anticipoDe(edicion) : undefined;
  const clase = pideClaseDelAnticipo(edicion, resumen) ? edicion.claseDelSaldo : null;
  return { ...(anticipo ? { anticipo } : {}), ...(clase ? { claseDelSaldoAFavor: clase } : {}) };
}

function datosDelDinero(edicion: EdicionDeCobro, recibidoCentavos: number): Partial<SolicitudDeCobro> {
  const escrito = edicion.monto.trim();
  const datos: Partial<SolicitudDeCobro> = { monto: escrito || centavosATexto(recibidoCentavos) };
  if (edicion.medio) datos.medio = edicion.medio;
  if (edicion.forma === 'deposito' && edicion.cuentaBancariaId) datos.cuentaBancariaId = edicion.cuentaBancariaId;
  const referencia = textoONulo(edicion.referencia);
  if (referencia) datos.referencia = referencia;
  const banco = textoONulo(edicion.bancoDelCheque);
  if (banco && edicion.medio === 'cheque') datos.bancoDelCheque = banco;
  return datos;
}
