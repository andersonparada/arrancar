import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type * as contrato from '../../../../core/contratos/cultivos-dia-de-cuadrilla.contratos.js';
import * as errores from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import type { LugarDeTarjeta } from '../../../dominio/dias-de-cuadrilla/lugar-de-la-tarjeta.js';
import type { DiaEscrito } from '../../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import type { AvisoDelDia, RespuestaDeDia } from '../../dto/dia-de-cuadrilla.dto.js';
import type * as filas from '../../puertos/puertos-de-dias.js';
import type { DependenciasDeDias } from './dependencias-de-dias.js';
import type { FormasDelDia } from './leer-para-guardar.js';

/** Antes de escribir nada: en una siembra se dice la parte, y solo se anotan labores de campo. */
export function exigirLugares({ tarjetas }: Pick<DiaEscrito, 'tarjetas'>, { formas }: FormasDelDia): void {
  for (const { lugar, formaDeLaborId } of tarjetas) {
    if (!lugar?.cicloId) continue;
    const { labor, destinoDelCosto } = formas.get(formaDeLaborId)!;
    if (!lugar.lugares) throw errores.faltaElLugar(labor);
    if (destinoDelCosto === 'administracion' || destinoDelCosto === 'ventas') throw errores.laborQueNoEsDeCampo(labor);
  }
}

/** Lo anotado sin siembra que Cultivos podría tener ya: la finca y si va a la bolsa. */
export interface TrabajoSinSiembra {
  localidadId: string;
  vaALaBolsa: boolean;
}

/**
 * Las tarjetas sin siembra que pueden repetir una labor de Cultivos: el trabajo común del campo y las labores sin
 * destino (así llegan las traídas de Cultivos). `null` si no hay ninguna.
 */
export function trabajoSinSiembra(
  { tarjetas, localidadId }: Pick<DiaEscrito, 'tarjetas' | 'localidadId'>,
  { formas }: FormasDelDia,
): TrabajoSinSiembra | null {
  const destinos = tarjetas
    .filter(({ lugar }) => !lugar?.cicloId)
    .map(({ formaDeLaborId }) => formas.get(formaDeLaborId)!.destinoDelCosto);
  const vaALaBolsa = destinos.includes('comun_del_campo');
  return vaALaBolsa || destinos.includes(null) ? { localidadId, vaALaBolsa } : null;
}

/** `null` si la siembra o el lote no están: Cultivos lo rechaza al registrar. */
function textoDe(siembras: contrato.SiembraParaLabores[], { cicloId, lugares }: LugarDeTarjeta): string | null {
  const siembra = siembras.find((s) => s.cicloId === cicloId);
  const [lugar] = lugares;
  return (lugar ? siembra?.parcelas.find(({ id }) => id === lugar.id)?.texto : siembra?.texto) ?? null;
}

/** El texto de cada tarjeta nueva de una siembra lo da Cultivos, y la tarjeta lo necesita antes de guardarse. */
export async function ponerTextos(
  { cultivos }: DependenciasDeDias,
  operador: Operador,
  { tarjetas, fecha }: { tarjetas: filas.FilaDeTarjeta[]; fecha: string },
): Promise<void> {
  const enSiembra = tarjetas.filter(({ lugar }) => lugar);
  const [primera] = enSiembra;
  if (!primera) return;
  if (!(await cultivos.activo(operador))) {
    throw errores.diaInvalido('Esta labor ya no se puede anotar ahí. Déjela como trabajo general.');
  }
  const { siembras } = await cultivos.lugares(operador, { localidadId: primera.localidadId, fecha });
  for (const tarjeta of enSiembra) {
    tarjeta.textoDelLugar = textoDe(siembras, tarjeta.lugar!);
  }
}

export interface GenteDeLasTarjetas {
  renglones: Pick<filas.FilaDeRenglon, 'tarjetaId' | 'trabajadorId' | 'parte' | 'horas' | 'cantidad'>[];
  nombres: ReadonlyMap<string, { nombre: string }>;
}

export const personasDe = (tarjetaId: string, { renglones, nombres }: GenteDeLasTarjetas) =>
  renglones
    .filter((r) => r.tarjetaId === tarjetaId)
    .map(({ trabajadorId, parte, horas, cantidad }) => ({
      trabajadorId,
      nombre: nombres.get(trabajadorId)?.nombre ?? 'Sin nombre',
      parte,
      horas,
      unidades: cantidad,
    }));

/** Las tarjetas nuevas de una siembra, como las pide la orden. */
export const porRegistrar = (
  tarjetas: filas.FilaDeTarjeta[],
  { formas, gente }: { formas: FormasDelDia; gente: GenteDeLasTarjetas },
): contrato.TarjetaPorRegistrar[] =>
  tarjetas
    .filter(({ lugar }) => lugar)
    .map(({ id, formaDeLaborId, lugar }) => {
      const { laborId, labor, unidad } = formas.formas.get(formaDeLaborId)!;
      return {
        laborDelDiaId: id,
        laborDePlanillaId: laborId,
        nombreDeLaLabor: labor,
        ...lugar!,
        unidad,
        personas: personasDe(id, gente),
      };
    });

export interface LaboresDelDia {
  labores: RespuestaDeDia['labores'];
  avisos: AvisoDelDia[];
}

const avisoDeAplicaciones = (cuantas: number): AvisoDelDia => ({
  codigo: 'aplicaciones_por_revisar',
  mensaje:
    cuantas === 1
      ? 'Había 1 aplicación anotada con esta labor. Revise si va en la siembra nueva.'
      : `Había ${cuantas} aplicaciones anotadas con esta labor. Revise si van en la siembra nueva.`,
});

/** Envía a Cultivos lo que cambió de sus labores; sin nada de siembras no envía nada. */
export async function enviarACultivos(
  { cultivos }: DependenciasDeDias,
  operador: Operador,
  orden: contrato.OrdenDeLaboresDelDia,
): Promise<LaboresDelDia> {
  const { tarjetas, cambiarGente, retirar } = orden;
  if (tarjetas.length + cambiarGente.length + retirar.length === 0) return { labores: [], avisos: [] };
  if (!(await cultivos.activo(operador))) throw errores.cultivosApagado();
  const { labores, aplicacionesPorRevisar } = await cultivos.registrar(operador, orden);
  const cuantas = aplicacionesPorRevisar.length;
  return {
    labores: labores.map(({ numero, textoDelLugar }) => ({ numero, lugar: textoDelLugar })),
    avisos: cuantas > 0 ? [avisoDeAplicaciones(cuantas)] : [],
  };
}
