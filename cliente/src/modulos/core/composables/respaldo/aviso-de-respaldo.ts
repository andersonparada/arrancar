import type { ProblemaDeRespaldo, RespaldoParaLaEmpresa, RespaldoParaSoporte } from '../../servicios/respaldo.api';
import { formatearFechaHora } from '../../utilidades/formato';

const COPIAS = { local: 'La copia en el servidor', externa: 'La copia fuera del servidor' } as const;

const MOTIVOS: Record<string, string> = {
  base: 'no se pudo leer la base de datos',
  archivos: 'no se pudieron empaquetar los archivos',
  guardar: 'no se pudo guardar el paquete (revise el espacio en disco)',
  destino: 'el destino externo no está disponible',
  copia: 'no se pudo cifrar o copiar al destino',
};

const FRASES: Record<ProblemaDeRespaldo['problema'], (motivo: string | null) => string> = {
  nunca: () => 'nunca se ha hecho',
  atrasado: () => 'está atrasada: la última buena tiene más de 26 horas',
  sin_configurar: () => 'no está configurada',
  fecha_futura: () => 'tiene una fecha futura: revise el reloj del servidor',
  fallo: (motivo) => `falló: ${MOTIVOS[motivo ?? ''] ?? 'revise el registro del respaldo'}`,
};

/** Soporte ve todo lo que no está al día; la empresa, solo lo que el servidor dice que le toca. */
export function debeAvisar(respaldo: RespaldoParaLaEmpresa | RespaldoParaSoporte | null): boolean {
  if (!respaldo?.vigilado || respaldo.alDia) return false;
  return !('avisar' in respaldo) || respaldo.avisar;
}

/** Sin el punto final de la hora («12:36 a. m.»), para que la frase no termine en dos. */
const ultima = (instante: string | null) => (instante ? formatearFechaHora(instante).replace(/\.$/, '') : 'nunca');

/** Las líneas que lee soporte: qué anda mal y de cuándo es la última copia buena. */
export function detalleDeRespaldo(respaldo: RespaldoParaSoporte): string[] {
  if (!respaldo.legible) return ['No se puede leer el estado del respaldo. Revise el servicio «respaldo».'];
  const problemas = respaldo.problemas.map(
    ({ copia, problema, motivo }) => `${COPIAS[copia]} ${FRASES[problema](motivo)}.`,
  );
  const fechas = `Última buena en el servidor: ${ultima(respaldo.ultimoLocal)}. Fuera: ${ultima(respaldo.ultimoExterno)}.`;
  return [...problemas, fechas];
}
