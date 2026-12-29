import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  CargoPorCobrarEnLaPropuesta,
  CargoPorPagarEnLaPropuesta,
  PropuestaDeCompensacion,
  SolicitudDeCompensacion,
  TipoDeRespaldo,
} from '../../servicios/tipos-de-compensaciones';
import { NOMBRES_DE_RESPALDO } from '../../textos-de-compensaciones';
import { notaDeRespaldo } from './nota-de-respaldo';

export type Lado = 'porCobrar' | 'porPagar';

/** El tope del servidor de documentos por lado. */
export const MAXIMO_DE_DOCUMENTOS = 100;

/** Montos escritos por documento; vacío es «no entra». */
export type Montos = Record<string, string>;

export interface EdicionDeCompensacion {
  porCobrar: Montos;
  porPagar: Montos;
  referenciaDelAcuerdo: string;
  tipoDeRespaldo: TipoDeRespaldo;
  numeroDeRespaldo: string;
  fechaDeRespaldo: string;
  fecha: string;
  motivoDeLaFecha: string;
  observaciones: string;
  confirmoSinRetencionPorCobrar: boolean;
  confirmoSinRetencionPorPagar: boolean;
  confirmoElUmbral: boolean;
}

/** Un documento de cualquiera de los dos lados, tal como se muestra en la pantalla. */
export interface RenglonPorElegir {
  cargoId: string;
  etiqueta: string;
  detalle: string;
  /** Lo más que puede entrar, en texto; `0.00` si está apagado. */
  maximo: string;
  saldo: string;
  /** Por qué no se puede elegir. */
  apagado: string | null;
  sinFactura: boolean;
}

export const centavos = (monto: string | undefined): number => aCentavos(monto ?? '') ?? 0;

export const opcionesDeRespaldo = (): { valor: TipoDeRespaldo; texto: string }[] =>
  (Object.keys(NOMBRES_DE_RESPALDO) as TipoDeRespaldo[]).map((valor) => ({
    valor,
    texto: NOMBRES_DE_RESPALDO[valor],
  }));

const propuestos = (cargos: readonly { cargoId: string; propuesto: string }[]): Montos =>
  Object.fromEntries(cargos.filter((c) => centavos(c.propuesto) > 0).map((c) => [c.cargoId, c.propuesto]));

export const edicionInicial = (propuesta: PropuestaDeCompensacion | null): EdicionDeCompensacion => ({
  porCobrar: propuestos(propuesta?.porCobrar ?? []),
  porPagar: propuestos(propuesta?.porPagar ?? []),
  referenciaDelAcuerdo: '',
  tipoDeRespaldo: 'liquidacion_firmada',
  numeroDeRespaldo: '',
  fechaDeRespaldo: '',
  fecha: '',
  motivoDeLaFecha: '',
  observaciones: '',
  confirmoSinRetencionPorCobrar: false,
  confirmoSinRetencionPorPagar: false,
  confirmoElUmbral: false,
});

const emitida = ({ fechaEmision, vencimiento }: { fechaEmision: string; vencimiento: string | null }) =>
  `Del ${formatearFecha(fechaEmision)}${vencimiento ? ` · vence ${formatearFecha(vencimiento)}` : ''}`;

function renglonPorCobrar(cargo: CargoPorCobrarEnLaPropuesta): RenglonPorElegir {
  const retenido = centavos(cargo.retencionSinDescontar) > 0;
  const nota = retenido ? ` · retenido sin descontar ${formatearMonto(cargo.retencionSinDescontar)}` : '';
  const apagado = centavos(cargo.disponible) > 0 ? null : 'Primero registre la retención que le hicieron.';
  return {
    ...{ cargoId: cargo.cargoId, etiqueta: cargo.etiqueta, saldo: cargo.saldo, apagado },
    detalle: `${emitida(cargo)}${nota}`,
    maximo: cargo.disponible,
    sinFactura: cargo.clase === 'pago_de_control',
  };
}

const renglonPorPagar = (cargo: CargoPorPagarEnLaPropuesta): RenglonPorElegir => ({
  ...{ cargoId: cargo.cargoId, etiqueta: cargo.etiqueta, saldo: cargo.saldo, sinFactura: false },
  detalle: emitida(cargo),
  maximo: cargo.autorizado ? cargo.saldo : '0.00',
  apagado: cargo.autorizado ? null : 'Falta autorizar.',
});

export const renglonesDelLado = (propuesta: PropuestaDeCompensacion, lado: Lado): RenglonPorElegir[] =>
  lado === 'porCobrar' ? propuesta.porCobrar.map(renglonPorCobrar) : propuesta.porPagar.map(renglonPorPagar);

export const totalDe = (montos: Montos): number =>
  Object.values(montos).reduce((total, monto) => total + centavos(monto), 0);

export interface ResumenDeLados {
  meDeben: number;
  lesDebo: number;
  /** Lo que se compensa: solo cuando las dos sumas son iguales. */
  compensado: number | null;
  /** Lo que la persona le seguirá debiendo, contando todos sus documentos. */
  quedaPorCobrar: number;
  quedaPorPagar: number;
}

const saldoTotal = (cargos: readonly { saldo: string }[]): number =>
  cargos.reduce((total, { saldo }) => total + centavos(saldo), 0);

export function resumenDeLados(propuesta: PropuestaDeCompensacion, edicion: EdicionDeCompensacion): ResumenDeLados {
  const meDeben = totalDe(edicion.porCobrar);
  const lesDebo = totalDe(edicion.porPagar);
  const compensado = meDeben === lesDebo && meDeben > 0 ? meDeben : null;
  return {
    meDeben,
    lesDebo,
    compensado,
    quedaPorCobrar: saldoTotal(propuesta.porCobrar) - (compensado ?? 0),
    quedaPorPagar: saldoTotal(propuesta.porPagar) - (compensado ?? 0),
  };
}

/** Reparte el total en el orden en que se ven los renglones elegidos (del más viejo al más nuevo). */
function repartir(total: number, renglones: readonly RenglonPorElegir[], montos: Montos): Montos {
  let resto = total;
  const nuevos: Montos = {};
  for (const { cargoId } of renglones) {
    const parte = Math.min(resto, centavos(montos[cargoId]));
    if (parte > 0) nuevos[cargoId] = centavosATexto(parte);
    resto -= parte;
  }
  return nuevos;
}

/** Baja el lado mayor hasta la suma del menor, quitando primero de los documentos más nuevos. */
export function igualar(propuesta: PropuestaDeCompensacion, edicion: EdicionDeCompensacion): EdicionDeCompensacion {
  const total = Math.min(totalDe(edicion.porCobrar), totalDe(edicion.porPagar));
  return {
    ...edicion,
    porCobrar: repartir(total, renglonesDelLado(propuesta, 'porCobrar'), edicion.porCobrar),
    porPagar: repartir(total, renglonesDelLado(propuesta, 'porPagar'), edicion.porPagar),
  };
}

export const lineasDe = (montos: Montos) =>
  Object.entries(montos)
    .filter(([, monto]) => centavos(monto) > 0)
    .map(([cargoId, monto]) => ({ cargoId, monto: centavosATexto(centavos(monto)) }));

const escrito = (texto: string): string | undefined => texto.trim() || undefined;

export const solicitudDeCompensacion = (
  { clienteId, proveedorId }: PropuestaDeCompensacion,
  edicion: EdicionDeCompensacion,
  claveDeIdempotencia: string,
): SolicitudDeCompensacion => {
  const conPapel = edicion.tipoDeRespaldo !== 'liquidacion_firmada';
  return {
    ...{ clienteId, proveedorId, claveDeIdempotencia, tipoDeRespaldo: edicion.tipoDeRespaldo },
    referenciaDelAcuerdo: edicion.referenciaDelAcuerdo.trim(),
    numeroDeRespaldo: conPapel ? escrito(edicion.numeroDeRespaldo) : undefined,
    fechaDeRespaldo: conPapel ? escrito(edicion.fechaDeRespaldo) : undefined,
    fecha: escrito(edicion.fecha),
    motivoDeLaFecha: escrito(edicion.motivoDeLaFecha),
    observaciones: escrito(edicion.observaciones),
    porCobrar: lineasDe(edicion.porCobrar),
    porPagar: lineasDe(edicion.porPagar),
    confirmoSinRetencionPorCobrar: edicion.confirmoSinRetencionPorCobrar,
    confirmoSinRetencionPorPagar: edicion.confirmoSinRetencionPorPagar,
    confirmoElUmbral: edicion.confirmoElUmbral,
  };
};

export function resumenParaConfirmar(nombre: string, resumen: ResumenDeLados, respaldo: TipoDeRespaldo): string {
  const dinero = (cantidad: number): string => formatearMonto(centavosATexto(cantidad));
  const nota = notaDeRespaldo(respaldo);
  return (
    `Se compensan ${dinero(resumen.compensado ?? 0)} con ${nombre}. No entra ni sale dinero. ` +
    `Después ${nombre} le seguirá debiendo ${dinero(resumen.quedaPorCobrar)} ` +
    `y usted le seguirá debiendo ${dinero(resumen.quedaPorPagar)}.` +
    (nota ? ` ${nota}` : '')
  );
}
