import { formatearFecha, formatearOpcion, formatearTexto } from '@/modulos/core/utilidades/formato';
import { diasQueDescansa, pideFecha } from './descanso-del-grupo';
import { OPCIONES_DE_PERIODICIDAD } from './edicion-de-grupo-de-pago';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';

/** El día de descanso y, en semanales y catorcenales, la fecha de la que sale. */
function delDescanso({ periodicidad, fechaAncla, diaDeDescanso }: GrupoDePago, diasDeLaSemana: number) {
  const descansa = { etiqueta: 'Descansa', valor: diasQueDescansa(diaDeDescanso, diasDeLaSemana) };
  if (!pideFecha(periodicidad)) return [descansa];
  return [{ etiqueta: 'Primer día de un período de pago', valor: formatearFecha(fechaAncla) }, descansa];
}

/**
 * Lo que muestra la tarjeta del grupo de pago además del código, ya con formato. `localidades` son los nombres por id
 * (vacío si el usuario no ve las localidades): sin localidad el grupo admite condiciones de cualquiera.
 */
export function detallesDeGrupoDePago(
  registro: GrupoDePago,
  localidades: Map<string, string>,
  diasDeLaSemana = 6,
): DetalleDeRegistro[] {
  const localidad = registro.localidadId === null ? 'Todas' : formatearTexto(localidades.get(registro.localidadId));
  return [
    { etiqueta: 'Nombre', valor: formatearTexto(registro.nombre) },
    { etiqueta: 'Cada cuánto se paga', valor: formatearOpcion(OPCIONES_DE_PERIODICIDAD, registro.periodicidad) },
    ...delDescanso(registro, diasDeLaSemana),
    { etiqueta: 'Localidad', valor: localidad },
  ];
}
