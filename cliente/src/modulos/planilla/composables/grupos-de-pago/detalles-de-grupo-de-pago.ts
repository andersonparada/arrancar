import { formatearFecha, formatearOpcion, formatearTexto } from '@/modulos/core/utilidades/formato';
import { OPCIONES_DE_PERIODICIDAD } from './edicion-de-grupo-de-pago';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';

/**
 * Lo que muestra la tarjeta del grupo de pago además del código, ya con formato. `localidades` son los nombres por id
 * (vacío si el usuario no ve las localidades): sin localidad el grupo admite condiciones de cualquiera.
 */
export function detallesDeGrupoDePago(registro: GrupoDePago, localidades: Map<string, string>): DetalleDeRegistro[] {
  const localidad = registro.localidadId === null ? 'Todas' : formatearTexto(localidades.get(registro.localidadId));
  return [
    { etiqueta: 'Nombre', valor: formatearTexto(registro.nombre) },
    { etiqueta: 'Cada cuánto se paga', valor: formatearOpcion(OPCIONES_DE_PERIODICIDAD, registro.periodicidad) },
    { etiqueta: 'Fecha ancla (inicio de un período)', valor: formatearFecha(registro.fechaAncla) },
    { etiqueta: 'Localidad', valor: localidad },
  ];
}
