import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidad, formatearFecha, formatearMonto, formatearOpcion } from '@/modulos/core/utilidades/formato';
import type { Contrato, EstadoDeContrato, FormaDeRenta } from '../../servicios/contratos.api';
import {
  LADOS_EN_CORTO,
  OPCIONES_DE_CLASE,
  OPCIONES_DE_ESTADO,
  OPCIONES_DE_PERIODICIDAD,
} from './opciones-de-contrato';

/** Cuántos días antes del fin se avisa «Vence en N días» (solo para mostrar; el servidor filtra por fecha). */
export const DIAS_PARA_AVISAR_EL_VENCIMIENTO = 60;

/** Una marca junto al nombre del contrato: su texto y su color. */
export interface EtiquetaDeContrato {
  texto: string;
  tono: 'campo' | 'trigo' | 'tierra' | 'rojo';
}

const MS_POR_DIA = 86_400_000;

/** Los días que faltan para una fecha `AAAA-MM-DD` (negativo si ya pasó), sin que la hora corra el día. */
export function diasHasta(fecha: string, hoy: string): number {
  const dia = (texto: string) => Date.UTC(...(texto.split('-').map(Number) as [number, number, number]));
  return Math.round((dia(fecha) - dia(hoy)) / MS_POR_DIA);
}

/** La fecha de hoy más `dias`, `AAAA-MM-DD` (para el filtro «por vencer»). */
export function fechaDentroDe(dias: number, hoy: string): string {
  const [anio = 0, mes = 1, dia = 1] = hoy.split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

const TONO_DEL_ESTADO: Record<EstadoDeContrato, EtiquetaDeContrato['tono']> = {
  vigente: 'campo',
  terminado: 'tierra',
  anulado: 'rojo',
};

function textoDeDias(dias: number): string {
  if (dias === 0) return 'Vence hoy';
  return dias === 1 ? 'Vence mañana' : `Vence en ${dias} días`;
}

/** «Vence hoy», «Vence mañana» o «Vence en N días»; `null` si no hay fin o falta más del plazo; «Venció…» si ya pasó. */
function etiquetaDeVencimiento(contrato: Contrato, hoy: string): EtiquetaDeContrato | null {
  if (contrato.estado !== 'vigente' || !contrato.fechaDeFin) return null;
  const dias = diasHasta(contrato.fechaDeFin, hoy);
  if (dias < 0) return { texto: 'Plazo vencido', tono: 'rojo' };
  if (dias > DIAS_PARA_AVISAR_EL_VENCIMIENTO) return null;
  return { texto: textoDeDias(dias), tono: 'trigo' };
}

/** Las marcas de un contrato: su estado si ya no está vigente, si debe inscribirse y si está por vencer. */
export function etiquetasDeContrato(contrato: Contrato, hoy: string): EtiquetaDeContrato[] {
  const etiquetas: EtiquetaDeContrato[] = [];
  if (contrato.estado !== 'vigente') {
    etiquetas.push({ texto: OPCIONES_DE_ESTADO[contrato.estado], tono: TONO_DEL_ESTADO[contrato.estado] });
  }
  if (contrato.estado === 'vigente' && contrato.debeInscribirse) {
    etiquetas.push({ texto: 'Debe inscribirse', tono: 'trigo' });
  }
  const vencimiento = etiquetaDeVencimiento(contrato, hoy);
  return vencimiento ? [...etiquetas, vencimiento] : etiquetas;
}

const cadaPeriodo = (contrato: Contrato): string =>
  contrato.periodicidad ? OPCIONES_DE_PERIODICIDAD[contrato.periodicidad].toLowerCase() : '';

const FRASES_DE_RENTA: Record<FormaDeRenta, (contrato: Contrato) => string> = {
  dinero: (contrato) => {
    const monto = formatearMonto(contrato.montoPorPeriodo, contrato.moneda ?? undefined);
    return `${monto} · ${cadaPeriodo(contrato)}${contrato.montoIncluyeIva ? ' (incluye IVA)' : ''}`;
  },
  especie_cantidad: (contrato) => {
    const cantidad = formatearCantidad(contrato.cantidadPorPeriodo, contrato.unidadDeEspecie ?? undefined, 3);
    return `${cantidad} de ${contrato.producto ?? 'producto'} · ${cadaPeriodo(contrato)}`;
  },
  especie_porcentaje: (contrato) =>
    `${contrato.porcentajeDeCosecha} % de la cosecha de ${contrato.producto ?? 'producto'} · ${cadaPeriodo(contrato)}`,
};

/** La renta en una frase: «Q1,500.00 · mensual», «40 quintales de maíz · por cosecha», «50 % de la cosecha de maíz». */
export const textoDeRenta = (contrato: Contrato): string =>
  contrato.formaDeRenta ? FRASES_DE_RENTA[contrato.formaDeRenta](contrato) : 'Sin renta (gratuito)';

/** Hasta cuándo rige: la fecha de fin o «Indefinido». */
export const textoDeVigencia = (contrato: Contrato): string =>
  `${formatearFecha(contrato.fechaDeInicio)} a ${contrato.fechaDeFin ? formatearFecha(contrato.fechaDeFin) : 'indefinido'}`;

/** El nombre corto de un contrato en listas y títulos: «Contrato 3-2026». */
export const nombreDeContrato = (contrato: Pick<Contrato, 'numero' | 'anioDeNumero'>): string =>
  `Contrato ${numeroConAnio(contrato.numero, contrato.anioDeNumero)}`;

/** Lo que muestra la tarjeta de un contrato en una lista. */
export const resumenDeContrato = (contrato: Contrato): DetalleDeRegistro[] => [
  {
    etiqueta: 'Clase',
    valor: `${formatearOpcion(OPCIONES_DE_CLASE, contrato.clase)} (${LADOS_EN_CORTO[contrato.lado].toLowerCase()})`,
  },
  { etiqueta: 'Contraparte', valor: contrato.contraparte },
  { etiqueta: 'Localidad', valor: contrato.localidadNombre },
  { etiqueta: 'Vigencia', valor: textoDeVigencia(contrato) },
  { etiqueta: 'Renta', valor: textoDeRenta(contrato), largo: true },
  { etiqueta: 'Parcelas', valor: contrato.parcelas.map(({ codigo }) => codigo).join(', '), largo: true },
];
