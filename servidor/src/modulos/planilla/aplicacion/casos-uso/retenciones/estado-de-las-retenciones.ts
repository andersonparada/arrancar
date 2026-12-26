import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { medirRetenciones } from '../../../dominio/embargos/disputa-de-la-retencion.js';
import { liberadoPorPagar } from '../../../dominio/embargos/liberado-por-pagar.js';
import { estadoDeLaLinea, type EstadoDeLaLinea } from '../../../dominio/embargos/partes-de-la-retencion.js';
import type {
  LineaRetenida,
  MedidaDeLaLinea,
  MotivoDeAviso,
  OrdenDeLaRetencion,
  RetencionesDeUnaPersona,
} from '../../../dominio/embargos/retencion.js';
import type {
  AprobacionesDeNotas,
  LectorDeRetenciones,
  PoliticasDeRetenciones,
  PresentacionDeLaLinea,
} from '../../puertos/puertos-de-retenciones.js';

export interface DependenciasDelEstado {
  lector: LectorDeRetenciones;
  politicas: PoliticasDeRetenciones;
  aprobaciones: AprobacionesDeNotas;
}

/** `oficio_de_alimentos`: su oficio no está claro o falta completarlo; `alimentos_lo_alcanzan`: está claro y frena. */
export type FrenoDeLaLinea = 'no_pagar' | 'oficio_de_alimentos' | 'alimentos_lo_alcanzan';

export interface LineaConEstado {
  linea: LineaRetenida;
  presentacion: PresentacionDeLaLinea;
  estado: EstadoDeLaLinea;
  avisos: MotivoDeAviso[];
  /** Qué frena lo que está en disputa, además de que falte la resolución. */
  frenos: FrenoDeLaLinea[];
}

export interface EstadoDeLasRetenciones {
  lineas: LineaConEstado[];
  /** Detrás de algún beneficiario hay líneas que no se ven. */
  incompleto: boolean;
  /** Bancos exige aprobar las notas: la separación de funciones no admite excepción. */
  sinExcepcion: boolean;
}

interface Reglas {
  siempre: boolean;
  conExcepcion: boolean;
}

function frenosDe(
  { frenadaPorAlimentos }: MedidaDeLaLinea,
  orden: OrdenDeLaRetencion | undefined,
  frenado: number,
): FrenoDeLaLinea[] {
  if (frenado <= 0) return [];
  const noPagar = orden !== undefined && (orden.detieneTodo || orden.detenido > 0);
  const frenos: (FrenoDeLaLinea | false | undefined)[] = [
    noPagar && 'no_pagar',
    frenadaPorAlimentos === 'por_aclarar' && 'oficio_de_alimentos',
    frenadaPorAlimentos === 'lo_alcanzan' && 'alimentos_lo_alcanzan',
  ];
  return frenos.filter((freno) => !!freno) as FrenoDeLaLinea[];
}

function lineasDe(
  persona: RetencionesDeUnaPersona,
  presentaciones: ReadonlyMap<string, PresentacionDeLaLinea>,
  { siempre, conExcepcion }: Reglas,
): LineaConEstado[] {
  const medidas = medirRetenciones(persona, { siempre });
  const porLiberar = liberadoPorPagar(persona, { siempre });
  return persona.lineas.map((linea) => {
    const medida = medidas.get(linea.lineaId)!;
    const orden = persona.ordenes.get(linea.descuentoId);
    const { porPagar: liberado, seLiberaHoy } = porLiberar.get(linea.lineaId) ?? { porPagar: [], seLiberaHoy: null };
    const estado = estadoDeLaLinea(linea, { medida, orden, reglas: { conExcepcion }, liberado, seLiberaHoy });
    const frenos = frenosDe(medida, orden, estado.frenado);
    return { linea, presentacion: presentaciones.get(linea.lineaId)!, estado, avisos: medida.avisos, frenos };
  });
}

function faltanLineas(
  presentaciones: ReadonlyMap<string, PresentacionDeLaLinea>,
  deVerdad: ReadonlyMap<string, number>,
): boolean {
  const visibles = new Map<string, number>();
  for (const { beneficiarioId } of presentaciones.values()) {
    if (beneficiarioId !== null) visibles.set(beneficiarioId, (visibles.get(beneficiarioId) ?? 0) + 1);
  }
  return [...deVerdad].some(([id, total]) => total > (visibles.get(id) ?? 0));
}

/**
 * Lo retenido con cuánto se puede pagar hoy, medido otra vez: lo usan igual la lista y el pago, para que la pantalla no
 * prometa lo que el pago rechaza. Corre dentro de la unidad de trabajo de quien lo llama.
 */
export async function estadoDeLasRetenciones(
  { lector, politicas, aprobaciones }: DependenciasDelEstado,
  operador: Operador,
  { conEmbargos }: { conEmbargos: boolean },
): Promise<EstadoDeLasRetenciones> {
  const leidas = await lector.leer({ conEmbargos });
  const siempre = await politicas.frenaSiempreLosAlimentos(operador);
  const sinExcepcion = await aprobaciones.encendidas(operador);
  const conExcepcion = !sinExcepcion && (await politicas.permiteExcepcion(operador));
  const reglas = { siempre, conExcepcion };
  return {
    lineas: leidas.personas.flatMap((persona) => lineasDe(persona, leidas.lineas, reglas)),
    incompleto: faltanLineas(leidas.lineas, leidas.lineasPorBeneficiario),
    sinExcepcion,
  };
}
