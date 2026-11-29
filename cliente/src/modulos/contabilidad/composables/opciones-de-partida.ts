import type { Cuenta } from '../servicios/cuentas.api';
import type { LineaDePartida } from '../servicios/partidas.api';

export interface OpcionDeSelector {
  valor: string | null;
  texto: string;
}

const textoDeCuenta = (codigo: string, nombre: string): string => `${codigo} · ${nombre}`;

/**
 * Las cuentas que se ofrecen en una línea: solo de detalle y activas, en el orden de la nomenclatura (por código, que es
 * como se buscan). Las que ya usa un borrador se conservan aunque se hayan inactivado, para no dejar la línea sin cuenta.
 */
export function opcionesDeCuentas(cuentas: Cuenta[], enUso: LineaDePartida[] = []): OpcionDeSelector[] {
  const usadas = new Set(enUso.map((linea) => linea.cuentaId));
  const ofrecidas = cuentas.filter((cuenta) => cuenta.esDeDetalle && (cuenta.activo || usadas.has(cuenta.id)));
  return ofrecidas
    .map((cuenta) => ({ valor: cuenta.id, texto: textoDeCuenta(cuenta.codigo, cuenta.nombre) }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es', { numeric: true }));
}

/** Los terceros por nombre, con «Sin tercero» al inicio. */
export function opcionesDeTerceros(terceros: { id: string; nombreMostrar: string }[]): OpcionDeSelector[] {
  const ordenados = [...terceros].sort((a, b) => a.nombreMostrar.localeCompare(b.nombreMostrar, 'es'));
  return [{ valor: null, texto: 'Sin tercero' }, ...ordenados.map((t) => ({ valor: t.id, texto: t.nombreMostrar }))];
}

/** Los mensajes del servidor que son de las líneas, para mostrarlos juntos arriba del cuadre. */
export function erroresDeLineas(errores: Record<string, string>): string[] {
  return Object.entries(errores)
    .filter(([campo]) => campo.startsWith('lineas'))
    .map(([, mensaje]) => mensaje);
}
