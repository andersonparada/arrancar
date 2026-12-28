import type { ProblemaDeRespaldo, RespaldoParaLaEmpresa, RespaldoParaSoporte } from '../../servicios/respaldo.api';
import { formatearFechaHora } from '../../utilidades/formato';

const COPIAS = {
  local: 'La copia en el servidor',
  externa: 'La copia fuera del servidor',
  nube: 'La copia en la nube',
} as const;

const MOTIVOS: Record<string, string> = {
  base: 'no se pudo leer la base de datos',
  archivos: 'no se pudieron empaquetar los archivos',
  guardar: 'no se pudo guardar el paquete (revise el espacio en disco)',
  destino: 'el destino externo no está disponible',
  copia: 'no se pudo cifrar o copiar al destino',
  llave: 'falta la llave para cifrar las copias',
  origen: 'no se pudo leer la copia cifrada',
  configuracion: 'está mal configurada',
  red: 'no se llegó al proveedor',
  credencial: 'el proveedor rechazó la credencial',
  reloj: 'el reloj del servidor está desajustado',
  rechazo: 'el proveedor rechazó la subida',
  vencida: 'el proveedor descartó una subida a medias; se empieza otra vez',
  comprobacion: 'lo que recibió el proveedor no coincide con lo enviado',
  ilegible: 'no se puede leer su estado; revise el servicio «nube»',
};

const FRASES: Record<ProblemaDeRespaldo['problema'], (problema: ProblemaDeRespaldo) => string> = {
  nunca: () => 'nunca se ha hecho',
  atrasado: ({ horas = 26 }) => `está atrasada: la última buena tiene más de ${horas} horas`,
  sin_configurar: () => 'no está configurada',
  fecha_futura: () => 'tiene una fecha futura: revise el reloj del servidor',
  fallo: ({ motivo }) => `falló: ${MOTIVOS[motivo ?? ''] ?? 'revise el registro del respaldo'}`,
};

/** Soporte ve todo lo que no está al día; la empresa, solo lo que el servidor dice que le toca. */
export function debeAvisar(respaldo: RespaldoParaLaEmpresa | RespaldoParaSoporte | null): boolean {
  if (!respaldo?.vigilado || respaldo.alDia) return false;
  return !('avisar' in respaldo) || respaldo.avisar;
}

/** Sin el punto final de la hora («12:36 a. m.»), para que la frase no termine en dos. */
const ultima = (instante: string | null) => (instante ? formatearFechaHora(instante).replace(/\.$/, '') : 'nunca');

/** Solo las copias que esta instalación tiene: la que no se usa no se nombra. */
function fechasDe({ ultimoLocal, ultimoExterno, ultimoNube }: RespaldoParaSoporte): string {
  const fechas = [`Última buena en el servidor: ${ultima(ultimoLocal)}.`];
  if (ultimoExterno !== undefined) fechas.push(`Fuera: ${ultima(ultimoExterno)}.`);
  if (ultimoNube !== undefined) fechas.push(`En la nube: ${ultima(ultimoNube)}.`);
  return fechas.join(' ');
}

/** Las líneas que lee soporte: qué anda mal y de cuándo es la última copia buena. */
export function detalleDeRespaldo(respaldo: RespaldoParaSoporte): string[] {
  if (!respaldo.legible) return ['No se puede leer el estado del respaldo. Revise el servicio «respaldo».'];
  const problemas = respaldo.problemas.map(
    (problema) => `${COPIAS[problema.copia]} ${FRASES[problema.problema](problema)}.`,
  );
  return [...problemas, fechasDe(respaldo)];
}
