import type { ClaseDelCargo } from './castigo.js';
import { esDevolucionPorCobrar } from './clase-del-cargo.js';

/** Lo que se sabe de la venta y de la empresa para advertir qué efecto fiscal tiene. */
export interface DatosDelAviso {
  clase: ClaseDelCargo;
  /** El tipo del cargo: «Otro cargo» no supone una venta. */
  tipo: string;
  /** La empresa está inscrita en el IVA. */
  inscrita: boolean;
  /** El régimen de ISR que rige la fecha del castigo; `no_aplica` o `sin_datos` si no hay uno. */
  regimenIsr: string;
  /** Dónde se registra el régimen depende de que la cuenta tenga Libro de compras. */
  libroDeComprasActivo: boolean;
}

export const NOMBRES_DE_REGIMEN: Readonly<Record<string, string>> = {
  utilidades: 'Sobre las utilidades',
  opcional_simplificado: 'Opcional simplificado',
  exento: 'Exento',
  no_aplica: 'No aplica',
  sin_datos: 'Sin registrar',
};

const DE_CONTROL = {
  inscrita: 'No lo trate como deducible mientras la venta no esté documentada y declarada; consulte a su contador.',
  noInscrita: 'Solo control.',
};

/** «Otro cargo» tampoco tiene factura, pero no se sabe si fue una venta. */
const DE_OTRO_CARGO = {
  inscrita: 'No lo trate como deducible mientras no esté documentado y declarado; consulte a su contador.',
  noInscrita: DE_CONTROL.noInscrita,
};

/** Devolver dinero no es una venta: no se ofrece como deducible, sin afirmar que nunca lo sea (CXC-5d). */
const DE_DEVOLUCION = {
  alCastigar:
    'Es dinero que se le devolvió al cliente, no una venta: no lo trate como cuenta incobrable deducible. Si denunció el cheque sin fondos, consulte a su contador si califica como pérdida por delito.',
  alRecuperar:
    'Es dinero que se le había devuelto al cliente, no una venta. Si dedujo esta pérdida, consulte a su contador.',
};

const deDevolucion = ({ inscrita }: DatosDelAviso, texto: string): string[] => [
  inscrita ? texto : DE_CONTROL.noInscrita,
];

const SIN_VUELTA = 'El castigo no cambia el Libro de ventas ni devuelve el impuesto ya declarado por esta factura.';
const SIN_EFECTO = 'No tiene efecto en el ISR en su régimen.';

const AL_CASTIGAR = {
  utilidades:
    'Puede ser deducible del ISR (art. 21) si es del giro habitual y guarda los requerimientos de cobro o el proceso judicial, hechos antes de que la deuda prescriba. Consulte a su contador.',
  sin_datos:
    'No está registrado el régimen de ISR de la empresa para esta fecha. Si es sobre las utilidades, el castigo puede ser deducible: guarde los requerimientos de cobro y consulte a su contador.',
};

const AL_RECUPERAR = {
  utilidades:
    'Si este castigo se dedujo del ISR, lo recuperado es renta gravada del período en que se recupera (art. 21).',
  sin_datos:
    'No está registrado el régimen de ISR de la empresa para la fecha del castigo. Si el castigo se dedujo, lo recuperado es renta gravada del período en que se recupera. Consulte a su contador.',
};

const dondeSeRegistra = ({ libroDeComprasActivo }: DatosDelAviso): string =>
  libroDeComprasActivo
    ? 'Regístrelo al editar la empresa, en «Datos fiscales del libro de compras».'
    : 'Se registra en Libro de compras; pida a soporte que lo active.';

const deControl = ({ inscrita, tipo }: DatosDelAviso): string[] => [
  (tipo === 'otro_cargo' ? DE_OTRO_CARGO : DE_CONTROL)[inscrita ? 'inscrita' : 'noInscrita'],
];

function delRegimen(datos: DatosDelAviso, textos: typeof AL_CASTIGAR): string {
  if (datos.regimenIsr === 'utilidades') return textos.utilidades;
  if (datos.regimenIsr === 'sin_datos') return `${textos.sin_datos} ${dondeSeRegistra(datos)}`;
  return SIN_EFECTO;
}

/** Los avisos de castigar, con el que depende del régimen de ISR aparte (la ventana lo renueva al cambiar la fecha). */
export function avisosDeLaPropuesta(datos: DatosDelAviso): { avisos: string[]; avisoDeIsr: string | null } {
  if (esDevolucionPorCobrar(datos)) return { avisos: deDevolucion(datos, DE_DEVOLUCION.alCastigar), avisoDeIsr: null };
  if (datos.clase === 'control') return { avisos: deControl(datos), avisoDeIsr: null };
  return { avisos: [SIN_VUELTA], avisoDeIsr: delRegimen(datos, AL_CASTIGAR) };
}

/** Los avisos del castigo según la clase del cargo (§24.8-G). Solo advierten: nunca impiden castigar. */
export function avisosDelCastigo(datos: DatosDelAviso): string[] {
  const { avisos, avisoDeIsr } = avisosDeLaPropuesta(datos);
  return avisoDeIsr === null ? avisos : [...avisos, avisoDeIsr];
}

/** Los avisos de una recuperación: es renta gravada solo si el castigo se pudo deducir. No genera débito de IVA. */
export function avisosDeLaRecuperacion(datos: DatosDelAviso): string[] {
  if (esDevolucionPorCobrar(datos)) return deDevolucion(datos, DE_DEVOLUCION.alRecuperar);
  if (datos.clase === 'control') return deControl(datos);
  return [delRegimen(datos, AL_RECUPERAR)];
}
