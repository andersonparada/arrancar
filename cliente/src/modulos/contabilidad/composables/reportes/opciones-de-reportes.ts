import type { Cuenta } from '../../servicios/cuentas.api';
import { TIPOS_DE_PARTIDA } from '../../textos';

export interface OpcionDeReporte {
  valor: string;
  texto: string;
}

const porCodigo = (a: OpcionDeReporte, b: OpcionDeReporte): number =>
  a.texto.localeCompare(b.texto, 'es', { numeric: true });

/**
 * Las cuentas para elegir en un reporte, en el orden de la nomenclatura. El Mayor admite cuentas de arriba (trae las de
 * detalle que cuelgan de ella); el auxiliar solo las de detalle. Las inactivas se conservan: tienen historia que consultar.
 */
export function opcionesDeCuentasDeReporte(cuentas: Cuenta[], soloDetalle: boolean, vacia?: string): OpcionDeReporte[] {
  const opciones = cuentas
    .filter((cuenta) => !soloDetalle || cuenta.esDeDetalle)
    .map((cuenta) => ({
      valor: cuenta.id,
      texto: `${cuenta.codigo} · ${cuenta.nombre}${cuenta.activo ? '' : ' (inactiva)'}`,
    }))
    .sort(porCodigo);
  return vacia ? [{ valor: '', texto: vacia }, ...opciones] : opciones;
}

/** Los terceros por nombre, con «Todos» al inicio. */
export function opcionesDeTercerosDeReporte(terceros: { id: string; nombreMostrar: string }[]): OpcionDeReporte[] {
  const ordenados = [...terceros].sort((a, b) => a.nombreMostrar.localeCompare(b.nombreMostrar, 'es'));
  return [
    { valor: '', texto: 'Todos los terceros' },
    ...ordenados.map((t) => ({ valor: t.id, texto: t.nombreMostrar })),
  ];
}

/** Todos los tipos de partida (también apertura, cierre y automática), por nombre, con «Todos» al inicio. */
export const OPCIONES_DE_TIPO_DEL_DIARIO: OpcionDeReporte[] = [
  { valor: '', texto: 'Todos los tipos' },
  ...Object.entries(TIPOS_DE_PARTIDA)
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
];
