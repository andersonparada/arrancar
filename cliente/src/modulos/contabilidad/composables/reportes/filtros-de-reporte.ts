import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { ConsultaDeReporte } from '../../servicios/reportes.api';

/** La fecha como `AAAA-MM-DD` en la hora del equipo (no la UTC, que a la noche ya es «mañana»). */
export function fechaIso(fecha: Date): string {
  const parte = (n: number): string => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${parte(fecha.getMonth() + 1)}-${parte(fecha.getDate())}`;
}

/** El primer día del mes de una fecha `AAAA-MM-DD`. */
export const primerDiaDelMes = (fecha: string): string => `${fecha.slice(0, 7)}-01`;

/** El rango con el que abre un libro: del primero del mes a hoy. */
export function rangoDelMes(hoy: Date = new Date()): { desde: string; hasta: string } {
  const fecha = fechaIso(hoy);
  return { desde: primerDiaDelMes(fecha), hasta: fecha };
}

/** Pide la fecha y dice cómo corregirla; sin problema devuelve `undefined`. */
export const errorDeFecha = (valor: string, etiqueta: string): string | undefined =>
  valor ? undefined : `Escriba la fecha ${etiqueta}.`;

/** El aviso del rango incompleto o al revés, antes de pedir nada al servidor. */
export function errorDeRango(desde: string, hasta: string): { desde?: string; hasta?: string } {
  const errores: { desde?: string; hasta?: string } = {};
  const sinDesde = errorDeFecha(desde, 'inicial');
  const sinHasta = errorDeFecha(hasta, 'final');
  if (sinDesde) errores.desde = sinDesde;
  if (sinHasta) errores.hasta = sinHasta;
  if (desde && hasta && desde > hasta)
    errores.hasta = 'La fecha final es anterior a la inicial. Corríjala o cambie la inicial.';
  return errores;
}

/** Deja en la consulta solo lo que tiene valor. */
export function sinVacios(datos: Record<string, string | number | null | undefined>): ConsultaDeReporte {
  const consulta: ConsultaDeReporte = {};
  for (const [clave, valor] of Object.entries(datos)) {
    const limpio = typeof valor === 'string' ? valor.trim() : valor;
    if (limpio !== '' && limpio !== null && limpio !== undefined) consulta[clave] = limpio;
  }
  return consulta;
}

/** Lo que se pide del Mayor: con una cuenta elegida, el rango de códigos no cuenta. */
export function consultaDelMayor(f: Record<'desde' | 'hasta' | 'cuentaId' | 'codigoDesde' | 'codigoHasta', string>) {
  const codigos = f.cuentaId ? {} : { codigoDesde: f.codigoDesde, codigoHasta: f.codigoHasta };
  return sinVacios({ desde: f.desde, hasta: f.hasta, cuentaId: f.cuentaId, ...codigos });
}

/** Un saldo con signo (positivo deudor, negativo acreedor) separado en monto y lado, para mostrarlo como «1,200.00 D». */
export function partirSaldo(saldo: string): { monto: string; lado: 'D' | 'A' | null } {
  const numero = Number(saldo);
  if (!Number.isFinite(numero) || numero === 0) return { monto: saldo.replace('-', ''), lado: null };
  return { monto: saldo.replace('-', ''), lado: numero > 0 ? 'D' : 'A' };
}

/** Cada lado dicho completo, para los lectores de pantalla. */
export const LADOS_DE_SALDO = { D: 'deudor', A: 'acreedor' } as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Si el texto tiene forma de identificador de documento. */
export const esIdentificador = (texto: string): boolean => UUID.test(texto.trim());

/** Cuántos faltan por traer de un reporte que se pide por páginas. */
export const faltanPorTraer = (traidos: number, total: number): number => Math.max(0, total - traidos);

/** El mensaje de un fallo del reporte; el reporte demasiado grande dice cómo acortarlo. */
export function mensajeDeFallo(error: unknown): string {
  if (error instanceof ErrorApi && error.codigo === 'reporte_demasiado_grande') {
    return `${error.message} Acorte el rango de fechas o elija una sola cuenta.`;
  }
  return error instanceof Error ? error.message : 'No se pudo armar el reporte. Revise su conexión e intente de nuevo.';
}

/** Las palabras de las claves técnicas que llevan tilde: las claves se escriben sin ella. */
const CON_TILDE: Record<string, string> = Object.fromEntries(
  [
    'administración agrícola agrícolas crédito débito depreciación estimación indemnización pérdida pérdidas préstamos',
    'producción provisión recuperación retención tránsito variación',
  ]
    .join(' ')
    .split(' ')
    .map((palabra) => [palabra.normalize('NFD').replaceAll(/\p{Diacritic}/gu, ''), palabra]),
);

/** Una clave técnica (`cuentas-por-pagar`, `provision_bono_14`) escrita para leerse: «Provisión bono 14». */
export function rotular(clave: string): string {
  const texto = clave
    .split(/[-_]/)
    .map((palabra) => CON_TILDE[palabra] ?? palabra)
    .join(' ')
    .trim();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Las líneas del encabezado de papel de un reporte con rango (y lo demás que se haya filtrado). */
export function lineasDelRango(
  filtros: { desde: string; hasta: string },
  extras: string[],
  formatear: (fecha: string) => string,
): string[] {
  const rango =
    filtros.desde || filtros.hasta ? [`Del ${formatear(filtros.desde)} al ${formatear(filtros.hasta)}`] : [];
  return [...rango, ...extras.filter(Boolean)];
}

/** El número de Diario (P-3 b) se da al cerrar el mes; antes de eso se dice que el mes sigue abierto. */
export const textoDelNumeroDeDiario = (numero: number | null): string =>
  numero === null ? 'Diario: mes sin cerrar' : `Diario n.º ${numero}`;

/** Lo que el encabezado de papel dice de la cuenta o del rango de códigos del Mayor. */
export function lineasDelMayor(
  filtros: { cuentaId: string; codigoDesde: string; codigoHasta: string },
  cuenta: string | undefined,
): string[] {
  if (filtros.cuentaId) return cuenta ? [`Cuenta: ${cuenta}`] : [];
  if (!filtros.codigoDesde && !filtros.codigoHasta) return [];
  return [`Cuentas ${filtros.codigoDesde || 'primera'} a ${filtros.codigoHasta || 'última'}`];
}
