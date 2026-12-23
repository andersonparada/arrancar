import { formatearFechaHora, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { CambioDeControl } from '../../servicios/solicitudes.api';
import { formatoDeNiveles } from '../configuracion/niveles-de-aprobacion';

const NOMBRES: Record<string, string> = {
  'bancos.aprobaciones.cheques': 'Aprobación de cheques',
  'bancos.aprobaciones.notas_de_debito': 'Aprobación de notas de débito',
  'bancos.aprobaciones.transferencias': 'Aprobación de transferencias',
  'bancos.aprobaciones.niveles': 'Niveles de aprobación',
  'bancos.aprobaciones.acumular_por': 'Suma por beneficiario',
};

const SUMAS: Record<string, string> = { dia: 'Por día', semana: 'Por semana', no: 'Sin sumar' };

/** El valor de un control como se lee: encendido o apagado, los niveles o la forma de sumar. */
export function textoDelControl(valor: unknown): string {
  if (typeof valor === 'boolean') return valor ? 'Encendida' : 'Apagada';
  if (Array.isArray(valor)) return formatoDeNiveles(valor);
  return typeof valor === 'string' ? (SUMAS[valor] ?? valor) : formatearTexto(null);
}

/** Si el cambio dejó sin efecto el control: una aprobación apagada o los pagos sin sumar. */
export const quedaDesactivado = (cambio: CambioDeControl): boolean =>
  cambio.valorVigente === false || cambio.valorVigente === 'no';

export interface CambioLegible {
  clave: string;
  nombre: string;
  antes: string;
  ahora: string;
  quien: string;
  motivo: string;
  desactivado: boolean;
}

export function cambioLegible(cambio: CambioDeControl): CambioLegible {
  return {
    clave: cambio.clave,
    nombre: NOMBRES[cambio.clave] ?? cambio.clave,
    antes: textoDelControl(cambio.valorAnterior),
    ahora: textoDelControl(cambio.valorVigente),
    quien: `${cambio.usuarioNombre}, ${formatearFechaHora(cambio.cambiadoEn)}`,
    motivo: cambio.motivo,
    desactivado: quedaDesactivado(cambio),
  };
}

/** La línea que se ve sin abrir: cuántos controles quedaron desactivados o, si ninguno, cuál fue el último cambio. */
export function resumenDeCambios(cambios: CambioLegible[]): string {
  const desactivados = cambios.filter((cambio) => cambio.desactivado);
  if (desactivados.length) {
    return `Controles de aprobación desactivados: ${desactivados.map((cambio) => cambio.nombre).join(', ')}`;
  }
  const [ultimo] = cambios;
  return ultimo ? `Último cambio en los controles: ${ultimo.nombre}, por ${ultimo.quien}` : '';
}
