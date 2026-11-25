import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFechaHora, formatearMonto, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Cierre, Hallazgo, RevisionDelCierre } from '../../servicios/cierres.api';
import { ETIQUETAS_DE_METODO } from '../compartido/etiquetas';

const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

/** «2026-03-01» se lee «Marzo 2026»; lo que no es un mes se deja como llegó. */
export function nombreDelMes(periodo: string): string {
  const [anio, mes] = periodo.split('-');
  const nombre = MESES[Number(mes) - 1];
  return nombre && anio ? `${nombre} ${anio}` : periodo;
}

/** Los cierres del más reciente al más antiguo. */
export const cierresRecientesPrimero = (cierres: readonly Cierre[]): Cierre[] =>
  [...cierres].sort((a, b) => b.periodo.localeCompare(a.periodo));

/**
 * El único mes que se ofrece reabrir: el último cerrado (los reabiertos no cuentan). El servidor lo valida de todos
 * modos; aquí solo se evita ofrecer el botón en meses que no lo admiten.
 */
export function mesReabrible(cierres: readonly Cierre[]): string | null {
  const cerrados = cierres.filter((cierre) => cierre.estado === 'cerrado');
  return cierresRecientesPrimero(cerrados)[0]?.periodo ?? null;
}

/** Los hallazgos que bloquean van primero. */
export const hallazgosOrdenados = (hallazgos: readonly Hallazgo[]): Hallazgo[] =>
  [...hallazgos].sort((a, b) => Number(b.nivel === 'bloquea') - Number(a.nivel === 'bloquea'));

/** Cuántos hallazgos de cada nivel hay. */
export function contarHallazgos(hallazgos: readonly Hallazgo[]): { bloqueos: number; avisos: number } {
  const bloqueos = hallazgos.filter((hallazgo) => hallazgo.nivel === 'bloquea').length;
  return { bloqueos, avisos: hallazgos.length - bloqueos };
}

const MAXIMO_DE_REFERENCIAS = 8;

/** Lo afectado por un hallazgo: las primeras referencias y cuántas faltan por nombrar. */
export function referenciasDelHallazgo(hallazgo: Hallazgo): string {
  if (hallazgo.detalle.length === 0) return '';
  const nombradas = hallazgo.detalle.slice(0, MAXIMO_DE_REFERENCIAS);
  const restantes = Math.max(hallazgo.cantidad, hallazgo.detalle.length) - nombradas.length;
  return restantes > 0 ? `${nombradas.join(', ')} y ${restantes} más` : nombradas.join(', ');
}

const articulos = (cantidad: number) => (cantidad === 1 ? '1 artículo' : `${cantidad} artículos`);

/** Lo que va a pasar al confirmar el cierre, en una frase. Sin `costos.ver` no se nombra el valor. */
export function resumenDeCierre({ periodo, totales }: Pick<RevisionDelCierre, 'periodo' | 'totales'>): string {
  const mes = nombreDelMes(periodo);
  if (totales.articulosConExistencia === 0) return `En ${mes} no hay existencias: se cerrará el mes sin renglones.`;
  const foto = `Se guardarán las existencias de ${articulos(totales.articulosConExistencia)} al cierre de ${mes}`;
  return totales.valorTotal === null ? `${foto}.` : `${foto}, con un valor de ${formatearMonto(totales.valorTotal)}.`;
}

/** Lo que se le dice a quien va a reabrir un mes: qué pasa con la foto y que solo se reabre de uno en uno. */
export const textoDeReapertura = (periodo: string): string =>
  `Las existencias guardadas al cierre de ${nombreDelMes(periodo)} dejarán de ser vigentes y el mes volverá a quedar ` +
  'por cerrar; al cerrarlo de nuevo se guarda una foto nueva. Para reabrir un mes anterior hay que reabrir primero este.';

const etiquetaDelMetodo = (metodo: string): string => (ETIQUETAS_DE_METODO as Record<string, string>)[metodo] ?? metodo;

/** «fecha por Nombre»; si no se conoce el nombre, solo la fecha (nunca el id interno del usuario). */
const conAutor = (fecha: string | null, nombre: string | null): string =>
  nombre ? `${formatearFechaHora(fecha)} por ${nombre}` : formatearFechaHora(fecha);

function detallesDeValor(cierre: Cierre): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  if (cierre.valorTotal !== null) {
    detalles.push({ etiqueta: 'Valor del inventario', valor: formatearMonto(cierre.valorTotal) });
  }
  if (cierre.articulosConExistencia !== null) {
    detalles.push({ etiqueta: 'Artículos con existencia', valor: String(cierre.articulosConExistencia) });
  }
  return detalles;
}

/** Los datos de un mes cerrado para su tarjeta, con formato. */
export function detallesDeCierre(cierre: Cierre): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    ...detallesDeValor(cierre),
    { etiqueta: 'Método de costeo', valor: etiquetaDelMetodo(cierre.metodo) },
    { etiqueta: 'Cerrado', valor: conAutor(cierre.cerradoEn, cierre.cerradoPorNombre) },
  ];
  if (cierre.estado !== 'reabierto') return detalles;
  const reabierto = conAutor(cierre.reabiertoEn, cierre.reabiertoPorNombre);
  return [
    ...detalles,
    { etiqueta: 'Reabierto', valor: reabierto },
    { etiqueta: 'Motivo de la reapertura', valor: formatearTexto(cierre.motivoDeReapertura), largo: true },
  ];
}
