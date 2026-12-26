import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../core/compartido/dominio/fecha-local.js';
import type { AccionSolicitable } from './acciones-autorizables.js';

/** En cuál de los casos está quien pide la autorización de algo que admite autoaprobación. */
export type CasoDeAutorizacion = 'sola' | 'otra' | 'bloqueada' | 'nadie';

/** Una persona que puede autorizar, como se le muestra a quien pide. */
export interface PersonaQueAutoriza {
  nombre: string;
  /** Su contraseña se la puso otra persona: hasta que la cambie no puede autorizar. */
  debeCambiarContrasena: boolean;
}

interface Operacion {
  nombre: string;
  femenino?: true;
}

const ANULACION: Operacion = { nombre: 'anulación', femenino: true };

const OPERACIONES: Partial<Record<AccionSolicitable, Operacion>> = {
  anular_venta: ANULACION,
  anular_recibo: ANULACION,
  anular_arqueo: ANULACION,
  anular_cobro_directo: ANULACION,
  devolver_otro_medio: { nombre: 'devolución', femenino: true },
  corregir_deposito: { nombre: 'corrección', femenino: true },
  retiro: { nombre: 'retiro' },
  gasto: { nombre: 'gasto' },
  descuento: { nombre: 'descuento' },
  exceder_limite: { nombre: 'crédito' },
  cobro_directo_sobre_tope: { nombre: 'cobro' },
};

const operacionDe = (accion: AccionSolicitable): { nombre: string; o: 'o' | 'a' } => {
  const { nombre, femenino } = OPERACIONES[accion] ?? { nombre: 'cambio' };
  return { nombre, o: femenino ? 'a' : 'o' };
};

/** «Ana», «Ana o Luis»; con `union` en «y», «Ana y Luis». */
function enLista(personas: readonly PersonaQueAutoriza[], union: 'o' | 'y'): string {
  const nombres = personas.map(({ nombre, debeCambiarContrasena }) =>
    debeCambiarContrasena ? `${nombre} (antes debe entrar y cambiar su contraseña)` : nombre,
  );
  const ultimo = nombres.pop()!;
  return nombres.length ? `${nombres.join(', ')} ${union} ${ultimo}` : ultimo;
}

/** Hasta cuándo no puede autoaprobarse y si consta que la otra persona tenía el permiso. */
export interface Bloqueo {
  hasta: Date;
  comprobada: boolean;
}

/** El rechazo y la ventana de quien no puede autoaprobarse por VU-P8. No afirma lo que la auditoría no permite saber. */
export function mensajeDeBloqueo({ hasta, comprobada }: Bloqueo, o: 'o' | 'a' = 'o'): string {
  const fecha = fechaLocalEn(hasta, ZONA_HORARIA_POR_OMISION).split('-').reverse().join('/');
  const causa = comprobada
    ? ', porque hace poco se le quitó el acceso a otra persona con este permiso.'
    : ': hubo un cambio de accesos y no se puede comprobar si esa persona tenía este permiso.';
  return `No puede autorizarl${o} usted hasta el ${fecha}${causa} Dé el permiso a alguien de confianza o espere a esa fecha.`;
}

/** El rechazo de quien escribe sus propios datos habiendo otra persona. */
export function mensajeDeAutorizacionPropia(accion: AccionSolicitable, personas: PersonaQueAutoriza[]): string {
  const { nombre, o } = operacionDe(accion);
  const [puede, pida] =
    personas.length > 1 ? ['pueden', 'Pida a una de esas personas que escriba'] : ['puede', 'Pídale que escriba'];
  return `No puede autorizar su propi${o} ${nombre}, porque ${enLista(personas, 'y')} también ${puede} hacerlo. ${pida} su usuario y contraseña.`;
}

export interface SituacionDeAutorizacion {
  accion: AccionSolicitable;
  caso: CasoDeAutorizacion;
  /** Vacía si quien pide no puede ver los nombres. */
  personas: PersonaQueAutoriza[];
  hasta: Date | null;
  /** Solo en el caso bloqueada: falso si no consta que la otra persona tenía el permiso. */
  comprobada?: boolean;
  /** Solo en el cobro directo sobre el tope. */
  topeEnCentavos: number | null;
}

function textoDelCaso({ accion, caso, personas, hasta, comprobada = true }: SituacionDeAutorizacion): string {
  const { o } = operacionDe(accion);
  if (caso === 'bloqueada') return mensajeDeBloqueo({ hasta: hasta!, comprobada }, o);
  if (caso === 'sola')
    return `Usted es la única persona que puede autorizarl${o}: escriba su usuario y contraseña. Quedará marcad${o} como autoaprobad${o}.`;
  if (caso === 'nadie')
    return `Usted no puede autorizarl${o}: pida a una persona con el permiso que escriba aquí su usuario y contraseña. Si nadie más lo tiene, dé el permiso a alguien de confianza.`;
  const quien = personas.length ? enLista(personas, 'o') : 'otra persona con permiso';
  return `Pida a ${quien} que escriba aquí su usuario y contraseña. Los suyos no sirven, porque hay otra persona que puede autorizarl${o}.`;
}

const enQuetzales = (centavos: number) =>
  `Q ${(centavos / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Lo que dice la ventana antes de escribir las credenciales. */
export function textoDeLaVentana(situacion: SituacionDeAutorizacion): string {
  const { topeEnCentavos } = situacion;
  const tope =
    topeEnCentavos === null ? '' : `Este cobro pasa del tope de la empresa (${enQuetzales(topeEnCentavos)}). `;
  return tope + textoDelCaso(situacion);
}
