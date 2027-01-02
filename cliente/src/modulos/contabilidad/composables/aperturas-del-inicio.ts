import type { AperturaDeModulo, InicioContable, VistaPreviaDeAperturas } from '../servicios/inicio.api';

/** Un aviso de la vista previa: `alerta` pide atender algo antes de armar; `info` solo informa. */
export interface AvisoDeApertura {
  tono: 'alerta' | 'info';
  texto: string;
  /** Se resuelve escribiendo la partida de apertura: el aviso ofrece el botón. */
  escribirApertura?: true;
}

/** Si el texto es una fecha `AAAA-MM-DD` que existe en el calendario. */
export function esFechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [anio = 0, mes = 0, dia = 0] = fecha.split('-').map(Number);
  const f = new Date(Date.UTC(anio, mes - 1, dia));
  return f.getUTCFullYear() === anio && f.getUTCMonth() === mes - 1 && f.getUTCDate() === dia;
}

/** El dinero viaja como texto con decimales: «cero» es cualquier cantidad que vale 0. */
export const esCero = (monto: string): boolean => Number(monto) === 0;

/** El nombre del rol según el catálogo de enlaces; sin él, la llave escrita como palabras. */
export function nombreDeRol(rol: string, nombres: Record<string, string>): string {
  if (nombres[rol]) return nombres[rol];
  const palabras = rol.replaceAll('_', ' ');
  return palabras.charAt(0).toUpperCase() + palabras.slice(1);
}

/** Si el saldo neto de un módulo es deudor, acreedor o cero (positivo = deudor). */
export function naturalezaDelSaldo(saldoNeto: string): 'deudor' | 'acreedor' | 'en cero' {
  const valor = Number(saldoNeto);
  if (valor === 0) return 'en cero';
  return valor > 0 ? 'deudor' : 'acreedor';
}

/** Si hay algo que mostrar de un módulo: líneas de su apertura o un desglose (aunque todo haya quedado en cero). */
export const tieneSaldos = (m: AperturaDeModulo): boolean => m.lineas.length > 0 || Boolean(m.desglose?.length);

/** Si ningún módulo tiene saldos ni pendientes: no habría aperturas que armar. */
export const sinSaldos = (vista: VistaPreviaDeAperturas): boolean =>
  vista.modulos.every((m) => !tieneSaldos(m) && m.pendientes.length === 0);

/** Si algo se llevó a la puente antes de armar: saldos de un módulo o el efectivo contado el primer día. */
export const hayQueCuadrar = (vista: VistaPreviaDeAperturas): boolean =>
  !sinSaldos(vista) || !esCero(vista.puente.efectivoContado);

/** Cómo se dice lo que quedó en la puente: se pasa a capital, y sin signo, que a la dueña no le dice nada. */
export const faltaPasarACapital = (diferencia: string, formatear: (sinSigno: string) => string): string =>
  `Falta pasar ${formatear(diferencia.replace('-', ''))} a capital. Lo hace su contador.`;

/** Una cifra con signo (positivo = deudor) como «Debe 10» o «Haber 10»; el cero va solo, sin lado. */
export function cifraConLado(monto: string, formatear: (sinSigno: string) => string): string {
  const texto = formatear(monto.replace('-', ''));
  if (esCero(monto)) return texto;
  return `${Number(monto) > 0 ? 'Debe' : 'Haber'} ${texto}`;
}

function avisosDeModulos(vista: VistaPreviaDeAperturas): AvisoDeApertura[] {
  return vista.modulos.flatMap((m) =>
    m.pendientes.map((texto) => ({ tono: 'alerta' as const, texto: `${m.nombreDelModulo}: ${texto}` })),
  );
}

/**
 * Lo que hay que saber antes de armar, solo con lo que dice el servidor: enlaces que faltan, lo que un módulo no
 * pudo calcular y cómo queda la puente.
 */
export function avisosDeLaVistaPrevia(vista: VistaPreviaDeAperturas, nombres: Record<string, string>) {
  const avisos: AvisoDeApertura[] = [];
  if (vista.sinEnlace.length > 0) {
    const roles = vista.sinEnlace.map((r) => nombreDeRol(r, nombres)).join(', ');
    avisos.push({ tono: 'alerta', texto: `Falta enlazar una cuenta para: ${roles}. Hágalo en Enlaces contables.` });
  }
  avisos.push(...avisosDeModulos(vista));
  if (vista.avisoDeResultados) avisos.push({ tono: 'alerta', texto: vista.avisoDeResultados });
  if (!vista.puente.hayPartidaDelContador && hayQueCuadrar(vista)) {
    const texto = 'El contador todavía no ha escrito su partida de apertura.';
    avisos.push({ tono: 'info', texto, escribirApertura: true });
  } else if (!esCero(vista.puente.diferencia)) {
    avisos.push({
      tono: 'alerta',
      texto: 'La cuenta puente no quedaría en cero: la partida del contador y los saldos de los módulos no cuadran.',
      escribirApertura: true,
    });
  }
  return avisos;
}

/**
 * Si se ofrece armar las aperturas: el inicio existe, el servidor no las ha armado y el usuario puede editar. Con la
 * carga inicial abierta no se ofrece (el servidor lo rechazaría): `cargaCerrada` en `false`; `null` si no se pudo leer.
 */
export const puedeArmarAperturas = (
  inicio: InicioContable | null,
  puedeEditar: boolean,
  cargaCerrada: boolean | null = null,
): boolean => puedeEditar && inicio !== null && !inicio.iniciadaEn && cargaCerrada !== false;

/** Si hay que explicar que las aperturas se armarán solas al cerrar la carga inicial. */
export const aperturasEsperanLaCarga = (inicio: InicioContable | null, cargaCerrada: boolean | null): boolean =>
  inicio !== null && !inicio.iniciadaEn && cargaCerrada === false;

/** Lo que se hace con lo que quedó en la puente; la misma frase del aviso de cierre de la carga. */
export const AYUDA_DE_LA_APERTURA =
  'Después de contar el efectivo del primer día, pase a capital lo que quedó en la cuenta puente. Si faltan ' +
  'sueldos o cuotas por pagar, van en esta misma partida.';

/** El resumen que se muestra al confirmar: qué módulos se llevan a la apertura y con qué fecha. */
export function resumenParaConfirmar(vista: VistaPreviaDeAperturas | null, fecha: string): string {
  const base = `Se armará la apertura contable con fecha ${fecha}`;
  const conSaldos = vista?.modulos.filter((m) => m.lineas.length > 0) ?? [];
  if (conSaldos.length === 0) return `${base}. Ningún módulo tiene saldos que llevar; la contabilidad queda iniciada.`;
  return `${base} con los saldos de: ${conSaldos.map((m) => m.nombreDelModulo).join(', ')}. Cada una queda contabilizada.`;
}
