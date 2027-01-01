/** La lógica de «Conectar mi certificador», sin Vue. */
import type {
  CausaDeDetencion,
  Certificador,
  Conexion,
  EstadoDeConexion,
  UsoDeConexion,
} from '../servicios/conexiones.api';

export interface EdicionDeConexion {
  abierta: boolean;
  paso: PasoDelAsistente;
  /** `null` mientras no se ha creado. */
  conexionId: string | null;
  certificador: string;
  nombre: string;
  uso: UsoDeConexion;
  contrasena: string;
  credenciales: Record<string, string>;
  /** Lo que respondió la última prueba. */
  prueba: { correcta: boolean; mensaje: string } | null;
}

export type PasoDelAsistente = 'certificador' | 'datos' | 'probar';

export const TITULOS_DE_PASO: Record<PasoDelAsistente, string> = {
  certificador: '¿Cuál es su certificador?',
  datos: 'Escriba los datos que le dieron',
  probar: 'Probar la conexión',
};

export const nuevaEdicion = (certificadores: readonly Certificador[]): EdicionDeConexion => ({
  abierta: true,
  paso: 'certificador',
  conexionId: null,
  certificador: certificadores.length === 1 ? certificadores[0]!.clave : '',
  nombre: certificadores.length === 1 ? certificadores[0]!.nombre : '',
  uso: 'pruebas',
  contrasena: '',
  credenciales: {},
  prueba: null,
});

/** Retoma una conexión a medias: en sus datos si le faltan, o directo a probarla. */
export function edicionDe(conexion: Conexion): EdicionDeConexion {
  const faltan = conexion.credenciales.some((una) => !una.guardada);
  const { id: conexionId, certificador, nombre, uso } = conexion;
  const base = { ...nuevaEdicion([]), conexionId, certificador, nombre, uso };
  return { ...base, paso: faltan ? 'datos' : 'probar' };
}

/** Después de elegir: quien no pide datos pasa directo a probar. */
export const pasoTrasElegir = (certificador: Certificador | undefined): PasoDelAsistente =>
  certificador?.credenciales.length ? 'datos' : 'probar';

/** Solo lo que se escribió: un campo vacío deja lo que ya estaba guardado. */
export function credencialesEscritas(credenciales: Record<string, string>): Record<string, string> {
  const escritas = Object.entries(credenciales).filter(([, valor]) => valor.trim() !== '');
  return Object.fromEntries(escritas.map(([campo, valor]) => [campo, valor.trim()]));
}

export const TEXTOS_DE_ESTADO: Record<EstadoDeConexion, string> = {
  borrador: 'Sin activar',
  activa: 'Activa',
  solo_consulta: 'Solo consulta',
  cerrada: 'Cerrada',
};

export const TEXTOS_DE_USO: Record<UsoDeConexion, string> = {
  pruebas: 'De pruebas',
  operacion: 'Para facturar de verdad',
};

export type CambioDeEstado = 'activar' | 'retirar' | 'cerrar';
export type ModoDeCambio = 'cambiar_certificador' | 'volver_al_portal';
export type AccionDeConexion = CambioDeEstado | ModoDeCambio | 'configurar' | 'reanudar' | 'factura_de_prueba';

const ACCIONES: Record<EstadoDeConexion, readonly AccionDeConexion[]> = {
  borrador: ['configurar', 'activar', 'cerrar'],
  activa: ['configurar', 'retirar', 'cerrar'],
  solo_consulta: ['configurar', 'activar', 'cerrar'],
  cerrada: [],
};

/** Lo que se ofrece según el estado; activar, solo si ya se probó con éxito. */
export function accionesDe(conexion: Conexion): AccionDeConexion[] {
  const { estado, resultadoDeLaPrueba, detenidaEn, admiteFacturaDePrueba } = conexion;
  const delEstado = ACCIONES[estado].filter((accion) => accion !== 'activar' || resultadoDeLaPrueba === 'correcta');
  const reanudar: AccionDeConexion[] = detenidaEn && estado !== 'cerrada' ? ['reanudar'] : [];
  const prueba: AccionDeConexion[] = admiteFacturaDePrueba ? ['factura_de_prueba'] : [];
  const dejar: AccionDeConexion[] = conexion.certificaVentas ? ['cambiar_certificador', 'volver_al_portal'] : [];
  return [...reanudar, ...delEstado, ...prueba, ...dejar];
}

const CONFIRMACIONES: Record<CambioDeEstado, { mensaje: string; peligroso: boolean }> = {
  activar: { mensaje: 'La conexión quedará activa, con el NIT actual de la empresa.', peligroso: false },
  retirar: { mensaje: 'Quedará solo para consultar lo ya certificado.', peligroso: true },
  cerrar: { mensaje: 'Se borran sus credenciales y no se puede volver a usar.', peligroso: true },
};

function avisoDeNotas(total: number): string {
  const notas = total === 1 ? 'Hay 1 nota' : `Hay ${total} notas`;
  return ` ${notas} que la SAT rechazó sin decidir: conviene decidir en la ficha de la venta.`;
}

/** Lo que se pregunta antes de cambiar el estado; al cerrar recuerda las notas sin decidir, sin impedirlo. */
export function confirmacionDe({ notasSinDecidir = 0 }: Conexion, accion: CambioDeEstado) {
  const base = CONFIRMACIONES[accion];
  if (accion !== 'cerrar' || notasSinDecidir === 0) return base;
  return { ...base, mensaje: `${base.mensaje}${avisoDeNotas(notasSinDecidir)}` };
}

/** Por qué está detenida una conexión, en palabras del operador. */
export const TEXTOS_DE_DETENCION: Record<CausaDeDetencion, string> = {
  credencial: 'El certificador no aceptó la clave. Cámbiela en «Configurar y probar».',
  nit: 'El NIT de la empresa ya no es el de esta conexión.',
  restauracion: 'Se restauró una copia de la base: cruce con la SAT lo emitido antes de reanudar.',
  a_mano: 'Se detuvo a mano.',
};

export function textoDeLaPrueba({ probadaEn, resultadoDeLaPrueba }: Conexion): string {
  if (!probadaEn) return 'Sin probar';
  return resultadoDeLaPrueba === 'correcta' ? 'La conexión respondió' : (resultadoDeLaPrueba ?? 'Sin respuesta');
}
