/** Cómo se lee cada factura por certificar y qué se le puede hacer, sin Vue. */
import type { Intento, Solicitud } from '../servicios/solicitudes.api';

export type GrupoDeSolicitud = 'sat' | 'usted' | 'solas' | 'terminadas';

export const GRUPOS: readonly { clave: GrupoDeSolicitud; titulo: string }[] = [
  { clave: 'usted', titulo: 'Necesitan que usted haga algo' },
  { clave: 'sat', titulo: 'La SAT las rechazó' },
  { clave: 'solas', titulo: 'Se resuelven solas' },
  { clave: 'terminadas', titulo: 'Ya terminadas' },
];

const EN_CAMINO: readonly string[] = ['pendiente', 'enviando', 'incierta', 'recibida'];

/** Se queda en su grupo hasta que se pide la factura que la sustituye. */
const rechazadaPorLaSat = (una: Solicitud) =>
  !una.sustituida && (una.aceptacion === 'rechazada' || una.motivoDeLaSat !== null);

/** La factura, nota o anulación rechazada que nadie ha corregido, descartado ni marcado como vista. */
const porAtender = ({ estado, atendida }: Solicitud) => estado === 'rechazada' && !atendida;

const pideAlgo = (una: Solicitud) =>
  una.puede.esperaReanudar ||
  una.estado === 'en_revision' ||
  (una.clase === 'documento' && (porAtender(una) || una.errorDeEntrega !== null));

export function grupoDe(una: Solicitud): GrupoDeSolicitud {
  if (rechazadaPorLaSat(una)) return 'sat';
  if (pideAlgo(una)) return 'usted';
  return EN_CAMINO.includes(una.estado) ? 'solas' : 'terminadas';
}

const TEXTOS_DE_ESTADO: Record<Solicitud['estado'], string> = {
  pendiente: 'Pendiente de certificar',
  enviando: 'Certificando…',
  incierta: 'Se cortó la conexión: estamos revisando',
  recibida: 'Certificada: guardando el documento',
  en_revision: 'Necesita que alguien la revise',
  certificada: 'Certificada',
  rechazada: 'Rechazada',
  cancelada: 'Cancelada',
};

const TEXTOS_DE_REVISION = {
  sin_respuesta: 'No se sabe si salió: búsquela en el portal de su certificador.',
  no_coincide: 'El documento que devolvió el certificador no coincide con lo enviado.',
  ilegible: 'No se pudo leer el documento que devolvió el certificador.',
} as const;

/** Lo que se lee distinto cuando la solicitud es para anular. */
const TEXTOS_DE_ANULACION: Partial<Record<Solicitud['estado'], string>> = {
  pendiente: 'Pendiente de anular',
  enviando: 'Pidiendo la anulación…',
  recibida: 'Anulada: guardando la respuesta',
  certificada: 'Anulada en la SAT',
  rechazada: 'No se anuló',
};

export function textoDelEstado({ estado, operacion, codigoDeRechazo, puede }: Solicitud): string {
  if (puede.esperaReanudar) return 'En espera: no se está enviando';
  if (estado === 'incierta' && codigoDeRechazo) return 'El certificador la rechazó; lo estamos confirmando';
  return (operacion === 'anular' ? TEXTOS_DE_ANULACION[estado] : undefined) ?? TEXTOS_DE_ESTADO[estado];
}

function rechazoDeLaSat({ motivoDeLaSat, aceptacion, sustituida, recursoDueno }: Solicitud): string {
  const porSustituir = aceptacion === 'rechazada' && !sustituida && recursoDueno === 'cuentas-por-cobrar.ventas';
  return porSustituir ? `${motivoDeLaSat} Abra la venta para emitir la factura que la sustituye.` : motivoDeLaSat!;
}

const QUE_HACER: Record<string, string> = {
  anular: 'La venta sigue vigente y su IVA se debe: ábrala y marque «Entendido» o vuelva a pedir la anulación.',
  'cuentas-por-cobrar.notas-de-venta': 'Abra la venta para pedirla otra vez o marcar «No la voy a repetir».',
  'cuentas-por-cobrar.devoluciones-de-venta': 'Abra la venta para repetirla o marcar «No la voy a repetir».',
};

function queHacerConLaRechazada({ operacion, recursoDueno, motivoDeRechazo }: Solicitud): string | null {
  const paso = QUE_HACER[operacion === 'anular' ? 'anular' : (recursoDueno ?? '')];
  return [motivoDeRechazo, paso].filter(Boolean).join(' ') || null;
}

/** Por qué está así, cuando hay algo que explicar. */
export function explicacionDe(una: Solicitud): string | null {
  if (una.puede.esperaReanudar) return 'La conexión está detenida: reanúdela en Mi certificador.';
  if (una.motivoDeLaSat) return rechazoDeLaSat(una);
  if (una.errorDeEntrega) return `No se pudo registrar: ${una.errorDeEntrega}`;
  if (una.motivoDeRevision === 'sin_respuesta' && una.operacion === 'anular') {
    return 'No se sabe si se anuló: busque la factura en el portal de su certificador.';
  }
  if (una.motivoDeRevision) return TEXTOS_DE_REVISION[una.motivoDeRevision];
  if (porAtender(una)) return queHacerConLaRechazada(una);
  return una.motivoDeRechazo;
}

const DOCUMENTOS: Record<string, string> = {
  FACT: 'Factura',
  FCAM: 'Factura cambiaria',
  FPEQ: 'Factura de pequeño contribuyente',
  FCAP: 'Factura cambiaria de pequeño contribuyente',
  NCRE: 'Nota de crédito',
  NDEB: 'Nota de débito',
  NABN: 'Nota de abono',
};

export function tituloDe({ operacion, tipoDte }: Solicitud): string {
  const documento = DOCUMENTOS[tipoDte] ?? `Documento ${tipoDte}`;
  return operacion === 'anular' ? `Anulación: ${documento.toLowerCase()}` : documento;
}

export interface BotonDeSolicitud {
  accion: 'registrar' | 'reintentar' | 'resolver' | 'detalle';
  texto: string;
}

const puedeResolver = ({ puede }: Solicitud) => puede.resolver === 'usted' || puede.resolver === 'usted_con_motivo';

/** Un botón por fila: lo que hay que hacer, o ver qué pasó si no le toca a quien mira. */
export function botonDe(una: Solicitud, tienePermiso: (permiso: string) => boolean): BotonDeSolicitud {
  if (puedeResolver(una) && tienePermiso('facturacion-fel.solicitudes.resolver')) {
    return { accion: 'resolver', texto: 'Resolver' };
  }
  if (una.puede.registrarEnSuMes && tienePermiso('facturacion-fel.solicitudes.resolver')) {
    return { accion: 'registrar', texto: 'Registrar en su mes' };
  }
  if (una.puede.reintentar && tienePermiso('facturacion-fel.solicitudes.reintentar')) {
    return { accion: 'reintentar', texto: 'Volver a intentar ya' };
  }
  return { accion: 'detalle', texto: 'Ver qué pasó' };
}

/** Por qué quien mira no puede resolverla, o qué se le pide si puede. */
export function quienDebeResolver({ puede, operacion }: Solicitud, conPermiso: boolean): string | null {
  const hizo = operacion === 'anular' ? 'Usted pidió la anulación' : 'Usted la facturó';
  if (!puede.resolver) return null;
  if (puede.resolver === 'no_es_soporte') return 'Soporte no resuelve facturas: lo hace alguien de la empresa.';
  if (puede.resolver === 'otra_persona') return `${hizo}: la tiene que revisar otra persona.`;
  if (!conPermiso) return 'La tiene que revisar quien tenga el permiso de resolver facturas.';
  return null;
}

const ACCIONES_DEL_HISTORIAL: Record<Intento['accion'], string> = {
  enviar: 'Se envió',
  consultar: 'Se preguntó al certificador',
  anular: 'Se pidió anular',
};

const RESULTADOS: Record<string, string> = {
  certificado: 'certificada',
  rechazado: 'la rechazó',
  no_existe: 'el certificador no la tiene',
  incierto: 'sin una respuesta clara',
  no_llego: 'no se pudo conectar',
  credenciales_invalidas: 'no aceptó la clave',
  rechazado_por_la_sat: 'la SAT la rechazó',
};

export const textoDelIntento = ({ accion, resultado }: Intento): string =>
  `${ACCIONES_DEL_HISTORIAL[accion]}: ${RESULTADOS[resultado] ?? resultado}`;

/** A dónde lleva el documento de la fila; solo las ventas tienen ficha enlazable. */
export function documentoDeLaTarjeta(
  { documento, recursoDueno }: Solicitud,
  tienePermiso: (permiso: string) => boolean,
): { texto: string; ventaId: string | null } | null {
  if (!documento) return null;
  if (!documento.visible) return { texto: 'Documento de otra caja', ventaId: null };
  const enlazable = recursoDueno === 'cuentas-por-cobrar.ventas' && tienePermiso('cuentas-por-cobrar.ventas.ver');
  return { texto: documento.referencia, ventaId: enlazable ? documento.id : null };
}
