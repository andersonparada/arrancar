import type { Novedad } from '../../servicios/novedades.api';
import { enPlural } from '../dia/textos-del-dia';
import { MOTIVOS_DE_AUSENCIA } from './novedades-de-captura';

const NOMBRES_DE_CLASE = {
  ausencia: 'Falta',
  dias: 'Días trabajados',
  horas: 'Horas extra',
  horas_ordinarias: 'Horas ordinarias',
  unidades: 'Unidades',
  monto: 'Monto único',
  horas_en_descanso_o_asueto: 'Trabajo en descanso o asueto (horas)',
} as const;

/** Lo que dice una novedad en una lista: «Horas extra · 2», «Falta · Permiso sin goce de sueldo»… */
export function textoDeNovedad(novedad: Novedad, formatearNumero: (valor: string | null) => string): string {
  const clase = NOMBRES_DE_CLASE[novedad.clase];
  if (novedad.motivoDeAusencia === 'vacaciones') return 'Vacaciones';
  if (novedad.clase === 'ausencia')
    return `${clase} · ${MOTIVOS_DE_AUSENCIA[novedad.motivoDeAusencia ?? 'injustificada']}`;
  const cifra = novedad.clase === 'monto' ? novedad.monto : novedad.cantidad;
  const texto = cifra === null ? clase : `${clase} · ${formatearNumero(cifra)}`;
  return novedad.loProducido ? `${texto} · produjo ${escrito(novedad.loProducido)}` : texto;
}

/** «20 cajas» de «20.00» y «caja». */
const escrito = ({ cantidad, unidad }: NonNullable<Novedad['loProducido']>): string =>
  `${Number(cantidad)} ${enPlural(unidad, Number(cantidad))}`;

/** Las novedades vigentes, por fecha y luego por nombre de la persona. */
export function novedadesVigentes(novedades: Novedad[], nombreDe: (trabajadorId: string) => string): Novedad[] {
  return novedades
    .filter((n) => n.estado === 'vigente')
    .sort(
      (a, b) =>
        a.fecha.localeCompare(b.fecha) || nombreDe(a.trabajadorId).localeCompare(nombreDe(b.trabajadorId), 'es'),
    );
}
