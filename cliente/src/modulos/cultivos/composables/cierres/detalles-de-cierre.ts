import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CierreDeCiclo, MetodoDelCierre } from '../../servicios/cierres.api';

const ORIGEN_DEL_METODO: Record<MetodoDelCierre['origen'], string> = {
  copia_del_ciclo: 'La configuración que el ciclo copió en su primera cosecha',
  vigente_al_cerrar: 'La configuración vigente al cerrar',
  relleno_por_migracion: 'La configuración vigente al actualizar el sistema',
};

/** Una cifra del cierre con lo que significa, dicho en términos contables. */
interface Cifra {
  etiqueta: string;
  valor: string | null;
  ayuda?: string;
}

/**
 * Las cifras del cierre en el orden en que se leen; solo las que el servidor mandó (sin `costos.ver` no hay ninguna).
 * La diferencia y sus dos partes llevan signo: positiva sube el costo y negativa lo baja.
 */
function cifrasDelCierre(cierre: CierreDeCiclo): DetalleDeRegistro[] {
  const cifras: Cifra[] = [
    { etiqueta: 'Costo real', valor: cierre.costoReal },
    { etiqueta: 'Costo provisional', valor: cierre.costoProvisional },
    { etiqueta: 'Pérdidas', valor: cierre.perdidas },
    {
      ...{ etiqueta: 'Diferencia del cierre', valor: cierre.diferencia },
      ayuda: 'Costo real menos costo provisional de lo cosechado',
    },
    {
      ...{ etiqueta: 'Ajuste al inventario', valor: cierre.absorbido },
      ayuda: 'Parte de la diferencia que se suma a lo cosechado que aún está en bodega, o se resta si es negativa',
    },
    {
      ...{ etiqueta: 'Ajuste a resultados (ya vendido o consumido)', valor: cierre.aResultados },
      ayuda: 'Parte de la diferencia que va a costo de ventas o al gasto del destino',
    },
    { etiqueta: 'Deterioro', valor: cierre.deterioro },
  ];
  return cifras.flatMap(({ etiqueta, valor, ayuda }) =>
    valor === null ? [] : [{ etiqueta, valor: formatearMonto(valor), ...(ayuda ? { ayuda } : {}) }],
  );
}

/** Lo que muestra la pestaña «Cierre» de un ciclo cerrado. */
export function detallesDeCierre(cierre: CierreDeCiclo): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Fecha del cierre', valor: formatearFecha(cierre.fecha) },
    ...cifrasDelCierre(cierre),
    { etiqueta: 'Método del costo conjunto', valor: ORIGEN_DEL_METODO[cierre.metodo.origen], largo: true },
  ];
}
