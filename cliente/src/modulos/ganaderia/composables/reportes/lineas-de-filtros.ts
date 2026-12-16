import type { Consulta } from '@/modulos/core/servicios/cliente-http';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { CampoDeFiltro, DefinicionDeReporte } from './definiciones-de-reportes';

/** Las opciones de cada selector, para decir en el papel «Finca: La Esperanza» y no un identificador. */
export type OpcionesPorCampo = Partial<Record<CampoDeFiltro, OpcionDeRegistro[]>>;

const ROTULOS: Partial<Record<CampoDeFiltro, string>> = {
  localidadId: 'Finca',
  especie: 'Especie',
  propietario: 'Propietario',
  loteId: 'Lote',
  categoria: 'Categoría',
  terceroId: 'Proveedor o cliente',
  tipo: 'Tipo de baja',
  conteoId: 'Conteo',
  compradorId: 'Comprador',
  periodo: 'Entregas',
};

function textoDe(campo: CampoDeFiltro, valor: string, opciones: OpcionesPorCampo): string {
  const opcion = opciones[campo]?.find((o) => o.valor === valor);
  return opcion?.texto ?? valor;
}

/** El período o la fecha del reporte, en una línea. */
function lineaDeFechas(consulta: Consulta): string[] {
  const { desde, hasta, fecha } = consulta;
  if (desde && hasta) return [`Del ${formatearFecha(String(desde))} al ${formatearFecha(String(hasta))}`];
  return fecha ? [`Al ${formatearFecha(String(fecha))}`] : [];
}

/**
 * Las líneas de filtros del encabezado de impresión: el período y cada filtro elegido con su nombre. Lo que no se
 * eligió no se dice (un filtro vacío es «todos»).
 */
export function lineasDeFiltros(
  definicion: DefinicionDeReporte,
  consulta: Consulta,
  opciones: OpcionesPorCampo,
): string[] {
  const elegidos = definicion.campos
    .filter((campo) => ROTULOS[campo] && consulta[campo] !== undefined)
    .map((campo) => `${ROTULOS[campo]}: ${textoDe(campo, String(consulta[campo]), opciones)}`);
  const sinGuia = consulta.sinGuia === 'true' ? ['Solo las que no traen guía'] : [];
  return [...lineaDeFechas(consulta), ...elegidos, ...sinGuia];
}
