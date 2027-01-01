import { aDiezmilesimas, deDiezmilesimas, sinCeros } from '../cantidades';
import { cantidadCon } from '../lotes/textos-de-varios';
import type { Confirmacion, Correccion, EstadoDeCorreccion } from '../../servicios/correcciones.api';

export const ESTADOS_DE_CORRECCION: Record<EstadoDeCorreccion, string> = {
  pedida: 'Por aprobar',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
  anulada: 'Retirada o anulada',
};

export const TONOS_DE_CORRECCION = {
  pedida: 'trigo',
  aprobada: 'campo',
  rechazada: 'rojo',
  anulada: 'tierra',
} as const;

export const TEXTOS_DE_CONFIRMACION: Record<Confirmacion, string> = {
  errorDePeso: 'Fue un error de peso, no una pérdida',
  noEsLaMismaDiferencia: 'No es la misma diferencia que ya se anotó',
  vioElConteoAnulado: 'Vi el conteo que se anuló',
};

export const REVISAR_ANTES_DE_CONTAR =
  'Revise los pesos antes de empezar a contar: lo que ya se contó no se puede corregir.';

export interface CambioDePeso {
  nombre: string;
  unidadNombre: string;
  cantidadAnterior: string;
  cantidadCorrecta: string;
}

/** «Lomos: 5 libras menos». */
export function resumenDeCambio({ nombre, unidadNombre, cantidadAnterior, cantidadCorrecta }: CambioDePeso): string {
  const diferencia = aDiezmilesimas(cantidadCorrecta) - aDiezmilesimas(cantidadAnterior);
  if (diferencia === 0) return `${nombre}: sin cambio`;
  const cuanto = cantidadCon(deDiezmilesimas(Math.abs(diferencia)), unidadNombre);
  return `${nombre}: ${cuanto} ${diferencia > 0 ? 'más' : 'menos'}`;
}

/** «45 libras → 40 libras». */
export const antesYDespues = ({ unidadNombre, cantidadAnterior, cantidadCorrecta }: CambioDePeso): string =>
  `${cantidadCon(cantidadAnterior, unidadNombre)} → ${cantidadCon(cantidadCorrecta, unidadNombre)}`;

/** Con una corrección anterior, lo que se anotó al hacer el lote ya no es lo que se corrige. */
export const anotadoAlPrincipio = ({
  cantidadOriginal,
  cantidadAnterior,
  unidadNombre,
}: CambioDePeso & { cantidadOriginal: string }): string | null =>
  sinCeros(cantidadOriginal) === sinCeros(cantidadAnterior)
    ? null
    : `Al hacer el lote se anotó ${cantidadCon(cantidadOriginal, unidadNombre)}.`;

/** La corrección trae también los productos que solo cambian de costo: esos no cambian de peso. */
export const cambioDePeso = ({ cantidadAnterior, cantidadCorrecta }: CambioDePeso): boolean =>
  aDiezmilesimas(cantidadAnterior) !== aDiezmilesimas(cantidadCorrecta);

export const resumenDeLaCorreccion = (correccion: Pick<Correccion, 'renglones'>): string =>
  correccion.renglones.filter(cambioDePeso).map(resumenDeCambio).join(', ');

export const tituloDeCorreccion = ({ numero, ordenNumero }: Pick<Correccion, 'numero' | 'ordenNumero'>): string =>
  `Corrección n.º ${numero} · lote n.º ${ordenNumero}`;

type ConMarcas = Pick<Correccion, 'tieneBoleta' | 'aprobadaPorElDueno' | 'autoaprobada'>;

/** Lo que se destaca en la ficha y en la lista: cómo se aprobó y si falta la boleta. */
export function marcasDe({ tieneBoleta, aprobadaPorElDueno, autoaprobada }: ConMarcas): string[] {
  const sola = aprobadaPorElDueno || autoaprobada;
  if (sola && !tieneBoleta) return ['Sin boleta y sin otra persona'];
  const marcas = [];
  if (aprobadaPorElDueno) marcas.push('Aprobado por el dueño, sin otra persona');
  if (autoaprobada) marcas.push('Autoaprobada');
  if (!tieneBoleta) marcas.push('Sin boleta');
  return marcas;
}

export interface Decision {
  confirmaciones: Partial<Record<Confirmacion, boolean>>;
  motivo: string;
}

/** Lo primero que falta para aprobar, dicho junto a donde se corrige. */
export function faltaParaAprobar(
  correccion: Pick<Correccion, 'avisos' | 'boletaObligatoria' | 'tieneBoleta' | 'aprobacion'>,
  { confirmaciones, motivo }: Decision,
): { campo: string; mensaje: string } | null {
  const { avisos, boletaObligatoria, tieneBoleta, aprobacion } = correccion;
  if (boletaObligatoria && !tieneBoleta) {
    return { campo: 'general', mensaje: 'Falta la foto de la boleta: la adjunta quien pidió la corrección.' };
  }
  const sinMarcar = avisos.find(({ confirma }) => confirma && !confirmaciones[confirma]);
  if (sinMarcar) {
    const texto = TEXTOS_DE_CONFIRMACION[sinMarcar.confirma!];
    return { campo: 'confirmaciones', mensaje: `Marque «${texto}», o rechace la corrección.` };
  }
  if (aprobacion?.propia && !motivo.trim()) {
    return { campo: 'motivo', mensaje: 'Escriba por qué la aprueba sin otra persona.' };
  }
  return null;
}

/** La marca de la tarjeta de un lote: lo pendiente manda sobre lo ya corregido. */
export function insigniaDelLote(ordenId: string, correcciones: readonly Pick<Correccion, 'ordenId' | 'estado'>[]) {
  const estados = correcciones.filter((c) => c.ordenId === ordenId).map((c) => c.estado);
  if (estados.includes('pedida')) return 'Peso por aprobar';
  return estados.includes('aprobada') ? 'Peso corregido' : undefined;
}
