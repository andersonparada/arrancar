import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CierreDeCiclo, MetodoDelCierre } from '../../servicios/cierres.api';

const ORIGEN_DEL_METODO: Record<MetodoDelCierre['origen'], string> = {
  copia_del_ciclo: 'La configuración que el ciclo copió en su primera cosecha',
  vigente_al_cerrar: 'La configuración vigente al cerrar',
  relleno_por_migracion: 'La configuración vigente al actualizar el sistema',
};

/** Las cifras del cierre en el orden en que se leen; solo las que el servidor mandó (sin `costos.ver` no hay ninguna). */
function cifrasDelCierre(cierre: CierreDeCiclo): DetalleDeRegistro[] {
  const cifras: Array<[string, string | null]> = [
    ['Costo real', cierre.costoReal],
    ['Costo provisional', cierre.costoProvisional],
    ['Pérdidas', cierre.perdidas],
    ['Diferencia', cierre.diferencia],
    ['Ajustado al inventario', cierre.ajustado],
    ['Deterioro', cierre.deterioro],
    ['Sin absorber', cierre.absorbido],
    ['A resultados', cierre.aResultados],
  ];
  return cifras.flatMap(([etiqueta, valor]) => (valor === null ? [] : [{ etiqueta, valor: formatearMonto(valor) }]));
}

/** Lo que muestra la pestaña «Cierre» de un ciclo cerrado. */
export function detallesDeCierre(cierre: CierreDeCiclo): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Fecha del cierre', valor: formatearFecha(cierre.fecha) },
    ...cifrasDelCierre(cierre),
    { etiqueta: 'Método del costo conjunto', valor: ORIGEN_DEL_METODO[cierre.metodo.origen], largo: true },
  ];
}
