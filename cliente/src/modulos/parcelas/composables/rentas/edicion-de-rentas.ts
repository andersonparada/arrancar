import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CuotaDeLaLista, EstadoDeCuota, FiltrosDeCuotas, LadoDeContrato } from '../../servicios/rentas.api';

/** Días de anticipación con que una cuota se muestra «por vencer» (el valor por omisión del servidor). */
export const DIAS_POR_VENCER = 15;

/** Lo que el operador elige para acotar la lista de rentas. */
export interface FiltrosDeRentas {
  estado: EstadoDeCuota | null;
  lado: LadoDeContrato | null;
  localidadId: string | null;
  soloVencidas: boolean;
}

export const FILTROS_DE_RENTAS_INICIALES: FiltrosDeRentas = {
  estado: 'pendiente',
  lado: null,
  localidadId: null,
  soloVencidas: false,
};

export const OPCIONES_DE_ESTADO_DE_CUOTA = [
  { valor: null, texto: 'Todos los estados' },
  { valor: 'pendiente', texto: 'Pendientes' },
  { valor: 'documentada', texto: 'Documentadas' },
  { valor: 'omitida', texto: 'Omitidas' },
];

export const OPCIONES_DE_LADO_DE_RENTA = [
  { valor: null, texto: 'Recibidos y otorgados' },
  { valor: 'recibido', texto: 'Recibidos (la empresa paga)' },
  { valor: 'otorgado', texto: 'Otorgados (la empresa cobra)' },
];

const NOMBRE_DEL_ESTADO: Record<EstadoDeCuota, string> = {
  pendiente: 'Pendiente',
  documentada: 'Documentada',
  omitida: 'Omitida',
};
export const nombreDelEstadoDeCuota = (estado: EstadoDeCuota): string => NOMBRE_DEL_ESTADO[estado];

/** Suma días a una fecha `aaaa-mm-dd` sin pasar por la zona horaria. */
export function sumarDiasAFecha(fecha: string, dias: number): string {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia + dias)).toISOString().slice(0, 10);
}

/** La consulta que entiende el servidor; «solo vencidas» son las pendientes con vencimiento antes de hoy. */
export function consultaDeRentas(filtros: FiltrosDeRentas, hoy: string): FiltrosDeCuotas {
  return {
    estado: filtros.soloVencidas ? 'pendiente' : (filtros.estado ?? undefined),
    lado: filtros.lado ?? undefined,
    localidadId: filtros.localidadId ?? undefined,
    venceAntesDe: filtros.soloVencidas ? sumarDiasAFecha(hoy, -1) : undefined,
  };
}

export const hayFiltrosDeRentas = (filtros: FiltrosDeRentas): boolean =>
  filtros.estado !== FILTROS_DE_RENTAS_INICIALES.estado ||
  Boolean(filtros.lado || filtros.localidadId || filtros.soloVencidas);

export type SituacionDeCuota = 'vencida' | 'por-vencer' | 'al-dia' | 'cerrada';

/** Si una cuota ya venció, vence pronto o aún está lejos; las documentadas y omitidas no urgen. */
export function situacionDeCuota(cuota: Pick<CuotaDeLaLista, 'estado' | 'vencimiento'>, hoy: string): SituacionDeCuota {
  if (cuota.estado !== 'pendiente') return 'cerrada';
  if (cuota.vencimiento < hoy) return 'vencida';
  return cuota.vencimiento <= sumarDiasAFecha(hoy, DIAS_POR_VENCER) ? 'por-vencer' : 'al-dia';
}

/** Cuántos días faltan (positivo) o pasaron (negativo) desde hoy hasta el vencimiento. */
export function diasParaVencer(vencimiento: string, hoy: string): number {
  const dias = (fecha: string) => Date.parse(`${fecha}T00:00:00Z`) / 86_400_000;
  return Math.round(dias(vencimiento) - dias(hoy));
}

const enDias = (cantidad: number) => `${cantidad} ${cantidad === 1 ? 'día' : 'días'}`;

/** «Venció hace 3 días», «Vence hoy», «Vence en 5 días»; vacío si la cuota ya no urge. */
export function textoDeVencimiento(cuota: Pick<CuotaDeLaLista, 'estado' | 'vencimiento'>, hoy: string): string {
  if (cuota.estado !== 'pendiente') return '';
  const dias = diasParaVencer(cuota.vencimiento, hoy);
  if (dias < 0) return `Venció hace ${enDias(-dias)}`;
  return dias === 0 ? 'Vence hoy' : `Vence en ${enDias(dias)}`;
}

function descripcionEnEspecie(cuota: CuotaDeLaLista): string {
  const producto = cuota.producto ? ` de ${cuota.producto}` : '';
  if (cuota.formaDeRenta === 'especie_cantidad') {
    const unidad = cuota.unidadDeEspecie ? ` ${cuota.unidadDeEspecie}` : '';
    return `${formatearCantidad(cuota.cantidad ?? '0')}${unidad}${producto}`;
  }
  return `${formatearCantidad(cuota.porcentajeDeCosecha ?? '0')} % de la cosecha${producto}`;
}

/** Lo que se espera en la cuota: dinero con su moneda, cantidad de producto o el porcentaje de la cosecha. */
export function descripcionDeLaRenta(cuota: CuotaDeLaLista): string {
  if (cuota.formaDeRenta !== 'dinero') return descripcionEnEspecie(cuota);
  return formatearMonto(cuota.monto ?? '0', cuota.moneda ?? undefined);
}

export const nombreDelContrato = (cuota: Pick<CuotaDeLaLista, 'contratoNumero' | 'contratoAnio'>): string =>
  numeroConAnio(cuota.contratoNumero, cuota.contratoAnio);

/** Una línea que identifica la cuota en una ventana o una confirmación. */
export const resumenDeLaCuota = (cuota: CuotaDeLaLista): string =>
  `cuota ${cuota.numero} del contrato ${nombreDelContrato(cuota)} (${cuota.contraparte}), ${descripcionDeLaRenta(cuota)}, que vence el ${formatearFecha(cuota.vencimiento)}`;

/** Lo que dice la ventana antes de marcar: qué pasa y, sobre todo, qué no pasa. */
export function mensajeDeMarca(cuota: CuotaDeLaLista): string {
  const hecho = cuota.lado === 'recibido' ? 'ya llegó la factura de' : 'ya se cobró';
  return `Se anotará que ${hecho} la ${resumenDeLaCuota(cuota)}. Es solo un recordatorio: no crea documentos, deudas ni pagos.`;
}

/** Lo que dice la confirmación antes de devolver una cuota a pendiente. */
export function mensajeDeDesmarcar(cuota: CuotaDeLaLista): string {
  const referencia = cuota.referencia ? ` Se pierde la referencia «${cuota.referencia}».` : '';
  return `La ${resumenDeLaCuota(cuota)} volverá a pendiente.${referencia}`;
}

/** Las acciones que corresponden a cada estado (el servidor valida de todos modos). */
export function accionesDeCuota(estado: EstadoDeCuota): { marcar: boolean; omitir: boolean; desmarcar: boolean } {
  return { marcar: estado === 'pendiente', omitir: estado === 'pendiente', desmarcar: estado === 'documentada' };
}

/** Las cuotas de un mes de vencimiento, con su título «noviembre de 2026». */
export interface GrupoDeCuotas {
  mes: string;
  titulo: string;
  cuotas: CuotaDeLaLista[];
}

const MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');

/** Agrupa por mes de vencimiento, del más próximo al más lejano. */
export function agruparPorMes(cuotas: CuotaDeLaLista[]): GrupoDeCuotas[] {
  const grupos = new Map<string, GrupoDeCuotas>();
  for (const cuota of [...cuotas].sort((a, b) => a.vencimiento.localeCompare(b.vencimiento))) {
    const mes = cuota.vencimiento.slice(0, 7);
    const titulo = `${MESES[Number(mes.slice(5)) - 1]} de ${mes.slice(0, 4)}`;
    const grupo = grupos.get(mes) ?? { mes, titulo, cuotas: [] };
    grupo.cuotas.push(cuota);
    grupos.set(mes, grupo);
  }
  return [...grupos.values()];
}

/** Las localidades que se ven en las cuotas, por nombre, para el filtro. */
export function localidadesDeLasCuotas(cuotas: CuotaDeLaLista[]): { id: string; nombre: string }[] {
  const porId = new Map(cuotas.map((cuota) => [cuota.localidadId, cuota.localidadNombre]));
  return [...porId].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}
