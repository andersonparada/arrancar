import type { LigaDeMovimiento, Movimiento } from '../../servicios/movimientos.api';
import { nombreDeModuloDeOrigen } from './origen-y-causa';

/** Lo que se sabe de la sesión para decir la salida de una liga. */
export interface AccesoALigas {
  moduloActivo: (modulo: string) => boolean;
  puede: (permiso: string) => boolean;
}

/** Lo de la nota que decide qué se dice de lo que tuvo ligado. */
export type NotaLigada = Pick<Movimiento, 'marcadaParaModulo' | 'puedeAnular'>;

/** Cuántos números se escriben antes de decir solo cuántos más hay. */
const MAXIMO_DE_NUMEROS = 3;

/** Con qué ficha y permiso se ve cada documento que liga; los costos no tienen enlace. */
const FICHAS = {
  pagos: { nombre: 'pago', ruta: 'cuentas-por-pagar.pagos.ficha', permiso: 'cuentas-por-pagar.pagos.ver' },
  cobros: { nombre: 'cobro', ruta: 'cuentas-por-cobrar.cobros.ficha', permiso: 'cuentas-por-cobrar.cobros.ver' },
} as const;

/** «4», «4 y 7», «4, 7 y 9» o «4, 7, 9 y 2 más». */
function numerosDe({ documentos }: LigaDeMovimiento): string {
  const numeros = documentos.map(({ numero }) => numero);
  const sobran = numeros.length - MAXIMO_DE_NUMEROS;
  if (sobran > 0) return `${numeros.slice(0, MAXIMO_DE_NUMEROS).join(', ')} y ${sobran} más`;
  const ultimo = numeros.pop() ?? '';
  return numeros.length > 0 ? `${numeros.join(', ')} y ${ultimo}` : ultimo;
}

const sonVarios = ({ documentos }: LigaDeMovimiento): boolean => documentos.length > 1;

function fraseDePagos(liga: LigaDeMovimiento): string {
  const enParte = liga.situacion === 'vigente_en_parte' ? ' en parte' : '';
  return `Aplicada${enParte} ${sonVarios(liga) ? 'a los pagos' : 'al pago'} ${numerosDe(liga)}`;
}

/** La primera parte de la explicación: con qué está ligado el movimiento. */
export function fraseDeLiga(liga: LigaDeMovimiento): string {
  const modulo = nombreDeModuloDeOrigen(liga.modulo);
  if (liga.situacion === 'anulada') {
    const que = liga.clase === 'costos' ? 'costos asignados' : liga.clase;
    return `Tuvo ${que} en ${modulo}, hoy anulados`;
  }
  if (liga.clase === 'costos') return `Tiene costos asignados en ${modulo}`;
  if (liga.clase === 'pagos') return `${fraseDePagos(liga)} de ${modulo}`;
  return `Respalda ${sonVarios(liga) ? 'los cobros' : 'el cobro'} ${numerosDe(liga)} de ${modulo}`;
}

const chequeRechazadoDe = (liga: LigaDeMovimiento): string =>
  sonVarios(liga) ? 'cuyos cheques fueron rechazados' : 'cuyo cheque fue rechazado';

/** Lo que hay que anular primero. */
function loQueSeAnula(liga: LigaDeMovimiento): string {
  if (liga.clase === 'costos') return 'la asignación';
  const { nombre } = FICHAS[liga.clase];
  return sonVarios(liga) ? `esos ${nombre}s` : `ese ${nombre}`;
}

/** La salida de una liga vigente; a quien no puede ver el documento se le dice a quién pedirlo. */
function salidaDe(liga: LigaDeMovimiento, paraQue: string, acceso: AccesoALigas): string {
  if (!acceso.moduloActivo(liga.modulo)) {
    return `, que hoy no está activo. Para ${paraQue}, pida a soporte que lo active. Después anule ${loQueSeAnula(liga)}.`;
  }
  const salida = `. Para ${paraQue}, anule primero ${loQueSeAnula(liga)}.`;
  if (liga.clase === 'costos' || acceso.puede(FICHAS[liga.clase].permiso)) return salida;
  return `${salida} Pídalo a quien lleva ${nombreDeModuloDeOrigen(liga.modulo)}.`;
}

/** Con todo ya anulado, la nota puede seguir marcada para un módulo apagado; «se puede anular» lo dice el servidor. */
function cierreDeLoAnulado(liga: LigaDeMovimiento, nota: NotaLigada, acceso: AccesoALigas): string {
  if (nota.marcadaParaModulo === liga.modulo && !acceso.moduloActivo(liga.modulo)) {
    return '. Sigue marcada para ese módulo, que hoy no está activo. Para cambiarla, pida a soporte que lo active.';
  }
  return nota.puedeAnular ? ': se puede anular, pero no eliminar.' : '.';
}

/** La explicación completa de la tarjeta de una nota: qué la liga y cómo salir. Sin montos ni nombres. */
export function explicacionDeLiga(liga: LigaDeMovimiento, nota: NotaLigada, acceso: AccesoALigas): string {
  if (liga.situacion === 'anulada') return `${fraseDeLiga(liga)}${cierreDeLoAnulado(liga, nota, acceso)}`;
  if (liga.situacion === 'rechazada')
    return `${fraseDeLiga(liga)}, ${chequeRechazadoDe(liga)}: no se cambia desde Bancos.`;
  return `${fraseDeLiga(liga)}${salidaDe(liga, 'cambiarla', acceso)}`;
}

/** Las etiquetas de la tarjeta por una liga; con costos o con lo ya anulado queda la que tenga. */
export function insigniaDeLigas(ligas: readonly LigaDeMovimiento[]): string | undefined {
  const aplicadas = ligas.filter(({ clase, situacion }) => clase !== 'costos' && situacion !== 'anulada');
  if (aplicadas.length === 0) return undefined;
  return aplicadas.every(({ situacion }) => situacion === 'vigente_en_parte') ? 'Aplicada en parte' : 'Aplicada';
}

/** Los enlaces a las fichas: solo con el módulo activo y el permiso de verlas. */
export function destinosDeLigas(ligas: readonly LigaDeMovimiento[], acceso: AccesoALigas) {
  return ligas.flatMap((liga) => {
    if (liga.clase === 'costos' || !acceso.moduloActivo(liga.modulo)) return [];
    const ficha = FICHAS[liga.clase];
    if (!acceso.puede(ficha.permiso)) return [];
    return liga.documentos.slice(0, MAXIMO_DE_NUMEROS).map(({ id, numero }) => ({
      texto: `Ver ${ficha.nombre} ${numero}`,
      to: { name: ficha.ruta, params: { id } },
    }));
  });
}

function textoEnElReporte(liga: LigaDeMovimiento): string {
  if (liga.clase === 'costos') return `Costos asignados en ${nombreDeModuloDeOrigen(liga.modulo)}`;
  if (liga.situacion === 'rechazada') return `${fraseDeLiga(liga)}, ${chequeRechazadoDe(liga)}`;
  return fraseDeLiga(liga);
}

/** Lo que el reporte de Movimientos pone donde va «Origen: …»; lo ya anulado no se menciona allí. */
export const textosDelReporte = (ligas: readonly LigaDeMovimiento[]): string[] =>
  ligas.filter(({ situacion }) => situacion !== 'anulada').map(textoEnElReporte);

/** La liga de costos vigentes del movimiento, si la tiene: no deja clasificarlo. */
export const costosAsignados = (ligas: readonly LigaDeMovimiento[]): LigaDeMovimiento | undefined =>
  ligas.find(({ clase, situacion }) => clase === 'costos' && situacion !== 'anulada');

/** Por qué un pendiente de «Sin clasificar» no se puede marcar. */
export function textoDePendienteConCostos(liga: LigaDeMovimiento, moduloActivo: AccesoALigas['moduloActivo']): string {
  return `${fraseDeLiga(liga)}${salidaDe(liga, 'clasificarlo', { moduloActivo, puede: () => true })}`;
}
