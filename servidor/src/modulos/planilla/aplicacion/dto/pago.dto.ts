import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type {
  ConstanciaDeEntrega,
  DestinoDelFaltante,
  EstadoDelPago,
  EstadoDelRetiro,
  FormaDePago,
  FormaDeRetiro,
  PagoDePlanilla,
  ReciboDelPago,
  RetiroDePlanilla,
} from '../../dominio/pagos/datos-de-pago.js';
import type { AvisoDePago } from '../../dominio/pagos/avisos-de-pago.js';
import type { VistaDeMontos } from './planilla.dto.js';

/** Un recibo dentro de un pago, con el nombre de la persona. El dinero va como texto, o `null` sin ver montos. */
export interface ReciboDelPagoDto {
  reciboId: string;
  trabajadorId: string;
  nombreDelTrabajador: string;
  monto: string | null;
  vigente: boolean;
  entregadoEn: string | null;
  entregadoPor: string | null;
  constancia: ConstanciaDeEntrega | null;
}

/** Un pago de planilla tal como lo ve la pantalla. */
export interface PagoDto {
  id: string;
  numero: number;
  anio: number;
  forma: FormaDePago;
  fecha: string;
  monto: string | null;
  movimientoId: string | null;
  retiroId: string | null;
  pagador: string | null;
  estado: EstadoDelPago;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  recibos: ReciboDelPagoDto[];
  /** Los avisos de este registro (cuenta reciente o repetida, bancarización): solo vienen al pagar. */
  avisos: AvisoDePago[];
  /** Solo en la ficha de un pago en efectivo: salió del dinero guardado y su anulación lo devuelve allí. */
  salioDelDineroGuardado?: boolean;
  fechaDeEntrega: string | null;
  /** Solo en la ficha: el primer día de la planilla más reciente de sus recibos vigentes. */
  inicioDeLaPlanilla?: string | null;
  reemplazaAId: string | null;
  corregidoEn: string | null;
  corregidoPor: string | null;
  motivoDeCorreccion: string | null;
  /** Solo en la ficha: el pago al que sustituye, el que lo corrigió y quién hizo la corrección. */
  reemplazaA?: { id: string; numero: number; anio: number } | null;
  reemplazadoPor?: { id: string; numero: number; anio: number } | null;
  corregidoPorNombre?: string | null;
}

/** Un retiro de efectivo; `repartido` es la suma de sus pagos vigentes y `disponible` lo que queda por repartir. */
export interface RetiroDto {
  id: string;
  numero: number;
  anio: number;
  forma: FormaDeRetiro;
  movimientoId: string;
  custodio: string;
  custodioUsuarioId: string | null;
  fecha: string;
  monto: string | null;
  estado: EstadoDelRetiro;
  repartido: string | null;
  disponible: string | null;
  sobrante: string | null;
  faltante: string | null;
  motivoDeFaltante: string | null;
  destinoDelFaltante: DestinoDelFaltante | null;
  /** El tercero del custodio a quien se le cobra el faltante. */
  custodioTerceroId: string | null;
  movimientoDeDepositoId: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  avisos: AvisoDePago[];
}

const texto = (centavos: number, vista: VistaDeMontos): string | null =>
  vista.verMontos ? deCentavos(centavos) : null;

function reciboDelPagoDto(recibo: ReciboDelPago, datos: { nombre: string; vista: VistaDeMontos }): ReciboDelPagoDto {
  const { montoCentavos, ...resto } = recibo;
  return { ...resto, nombreDelTrabajador: datos.nombre, monto: texto(montoCentavos, datos.vista) };
}

/** Las personas de un pago, por nombre. */
const porNombre = (a: ReciboDelPagoDto, b: ReciboDelPagoDto): number =>
  a.nombreDelTrabajador.localeCompare(b.nombreDelTrabajador, 'es');

/** El único lugar donde se decide qué dinero de un pago ve cada quien: sin `montos.ver`, sale en `null`. */
export function proyectarPago(
  pago: PagoDePlanilla,
  datos: { nombres: ReadonlyMap<string, string>; vista: VistaDeMontos; avisos?: AvisoDePago[] },
): PagoDto {
  const { montoCentavos, recibos, ...resto } = pago;
  const { nombres, vista } = datos;
  return {
    ...resto,
    monto: texto(montoCentavos, vista),
    recibos: recibos
      .map((recibo) => reciboDelPagoDto(recibo, { nombre: nombres.get(recibo.trabajadorId) ?? '', vista }))
      .sort(porNombre),
    avisos: datos.avisos ?? [],
  };
}

/**
 * Lo mismo para un retiro: con `repartidoCentavos` calcula lo disponible. El monto retirado sigue `vista`; lo repartido
 * y lo que sale de ello siguen `vistaDeLoRepartido` (sin ver completos los pagos del retiro, va en `null`).
 */
export function proyectarRetiro(
  retiro: RetiroDePlanilla,
  datos: {
    repartidoCentavos: number;
    vista: VistaDeMontos;
    vistaDeLoRepartido?: VistaDeMontos;
    avisos?: AvisoDePago[];
  },
): RetiroDto {
  const { montoCentavos, sobranteCentavos, faltanteCentavos, creadoPor: _creadoPor, ...resto } = retiro;
  const { vista, repartidoCentavos } = datos;
  const derivado = datos.vistaDeLoRepartido ?? vista;
  const disponible = retiro.estado === 'abierto' ? montoCentavos - repartidoCentavos : 0;
  return {
    ...resto,
    monto: texto(montoCentavos, vista),
    repartido: texto(repartidoCentavos, derivado),
    disponible: texto(disponible, derivado),
    sobrante: texto(sobranteCentavos, derivado),
    faltante: texto(faltanteCentavos, derivado),
    avisos: datos.avisos ?? [],
  };
}
