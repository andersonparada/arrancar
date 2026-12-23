import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import {
  formatearCantidad,
  formatearFecha,
  formatearFechaHora,
  formatearMonto,
  formatearTexto,
} from '@/modulos/core/utilidades/formato';
import type { Jornada, SituacionDeJornada } from '../../servicios/jornadas.api';

export const NOMBRES_DE_SITUACION: Record<SituacionDeJornada, string> = {
  sin_repartir: 'Sin repartir',
  repartida: 'Repartida',
  en_planilla_calculada: 'En planilla calculada',
  en_planilla_cerrada: 'En planilla aprobada',
  de_contratista: 'De contratista',
  anulada: 'Anulada',
};

/** Qué se puede hacer todavía con la jornada, según su situación (el servidor vuelve a revisarlo). */
export const accionesDeLaJornada = (situacion: SituacionDeJornada) => ({
  repartir: situacion === 'sin_repartir' || situacion === 'repartida',
  cambiar: situacion === 'sin_repartir' || situacion === 'repartida' || situacion === 'de_contratista',
});

/** Por qué no se puede cambiar y cómo seguir; `null` si se puede o no hace falta decirlo. */
export function porQueNoCambia(situacion: SituacionDeJornada): string | null {
  if (situacion === 'en_planilla_calculada') {
    return 'Ya está en una planilla calculada: vuelva esa planilla a borrador, corrija y vuelva a calcular.';
  }
  if (situacion === 'en_planilla_cerrada') {
    return 'Ya está en una planilla aprobada: para cambiarla hay que anular la planilla, o pagar la diferencia en una complementaria.';
  }
  return null;
}

/** Las que falta repartir primero, la más antigua arriba; después las demás, de la más reciente a la más vieja. */
export function ordenarJornadas(jornadas: Jornada[]): Jornada[] {
  const pendiente = (j: Jornada) => j.situacion === 'sin_repartir';
  return [...jornadas].sort(
    (a, b) =>
      Number(pendiente(b)) - Number(pendiente(a)) ||
      (pendiente(a) ? a.fecha.localeCompare(b.fecha) : b.fecha.localeCompare(a.fecha)),
  );
}

export const nombreDeLaCuadrilla = (jornada: Pick<Jornada, 'cuadrilla'>): string =>
  jornada.cuadrilla ?? 'Cuadrilla de otra localidad';

export const textoDeUnidades = (cantidad: string | null, unidad: string | null): string =>
  cantidad === null ? '—' : `${formatearCantidad(cantidad)} ${unidad ?? 'unidades'}`;

export const detallesDeLaTarjetaDeJornada = (jornada: Jornada): DetalleDeRegistro[] => [
  { etiqueta: 'Fecha', valor: formatearFecha(jornada.fecha) },
  { etiqueta: 'Localidad', valor: formatearTexto(jornada.localidadNombre) },
  { etiqueta: 'Personas y jornales', valor: `${jornada.personas} · ${formatearCantidad(jornada.jornales)}` },
  { etiqueta: 'Unidades', valor: textoDeUnidades(jornada.unidades, jornada.unidad) },
];

const delContratista = (jornada: Jornada): DetalleDeRegistro[] =>
  jornada.montoEsperado === null
    ? []
    : [
        {
          etiqueta: 'Monto esperado en su factura',
          valor: formatearMonto(jornada.montoEsperado),
          ayuda: 'No genera ningún pago: la factura del contratista se registra aparte.',
        },
      ];

export function detallesDeLaFichaDeJornada(jornada: Jornada): DetalleDeRegistro[] {
  const reparto = jornada.repartidaEn
    ? `${formatearTexto(jornada.repartidaPorNombre)}, ${formatearFechaHora(jornada.repartidaEn)}`
    : '—';
  return [
    ...detallesDeLaTarjetaDeJornada(jornada),
    { etiqueta: 'Situación', valor: NOMBRES_DE_SITUACION[jornada.situacion] },
    ...(jornada.clase === 'propia' ? [{ etiqueta: 'Repartida por', valor: reparto }] : delContratista(jornada)),
    { etiqueta: 'Observaciones', valor: formatearTexto(jornada.observaciones) },
    ...(jornada.motivoDeAnulacion ? [{ etiqueta: 'Motivo de la anulación', valor: jornada.motivoDeAnulacion }] : []),
  ];
}
