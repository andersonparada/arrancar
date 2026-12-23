import type { HallazgoDeCierre } from '../../../../core/contratos/empresas.contratos.js';
import { textoDeCorteDistinto } from '../../../dominio/avisos-de-saldo-inicial.js';
import { textoDeCostosAnterioresEnElCierre, type CostoAnterior } from '../../../dominio/costos-antes-del-inicio.js';
import { enDiaMesAnio } from '../../../dominio/subproducto-tras-cierre.js';
import type { RenglonDeRevisionDeSaldos } from '../../puertos/carga-inicial.js';

type Codigo = RenglonDeRevisionDeSaldos['hallazgo'];

/** Los costos de antes del inicio que todavía quedan: es el estado que no se deja crear, así que pide motivo. */
export function hallazgoDeCostosAnteriores(
  costos: readonly CostoAnterior[],
  fechaDeInicio: string,
): HallazgoDeCierre[] {
  if (costos.length === 0) return [];
  const mensaje = textoDeCostosAnterioresEnElCierre({ costos, fechaDeInicio });
  return [{ codigo: 'costos_anteriores_al_inicio', nivel: 'pide_motivo', mensaje, registro: null }];
}

const CODIGOS: Readonly<Record<Codigo, string>> = {
  compras_en_ciclo: 'compras_anteriores_en_ciclo_con_saldo',
  compras_en_bolsa: 'compras_anteriores_en_bolsa_comun',
  corte_distinto: 'corte_distinto_del_dia_anterior',
};

function mensajeDe(renglon: RenglonDeRevisionDeSaldos, fechaDeInicio: string): string {
  const { hallazgo, cantidad, corte } = renglon;
  if (hallazgo === 'corte_distinto') return textoDeCorteDistinto(corte ?? '', fechaDeInicio);
  const antes = enDiaMesAnio(fechaDeInicio);
  const una = cantidad === 1;
  const compras = una ? '1 compra' : `${cantidad} compras`;
  const contada = una ? 'no esté contada' : 'no estén contadas';
  if (hallazgo === 'compras_en_ciclo')
    return `Tiene ${compras} de antes del ${antes} cargada${una ? '' : 's'} aparte de su saldo inicial. Revise que ${contada} también en ese saldo.`;
  return `A su bolsa común ${una ? 'entró' : 'entraron'} ${compras} de antes del ${antes}, y en esa localidad hay ciclos con saldo inicial. Revise que ${contada} también en esos saldos.`;
}

const RESTOS: Readonly<Record<Codigo, { uno: string; varios: string; que: string; loVe: [string, string] }>> = {
  compras_en_ciclo: {
    uno: 'ciclo más',
    varios: 'ciclos más',
    que: 'con compras de antes del inicio',
    loVe: ['lo', 'los'],
  },
  compras_en_bolsa: {
    uno: 'localidad más',
    varios: 'localidades más',
    que: 'con compras de antes del inicio',
    loVe: ['la', 'las'],
  },
  corte_distinto: { uno: 'ciclo más', varios: 'ciclos más', que: 'con otro corte', loVe: ['lo', 'los'] },
};

function restoDe(hallazgo: Codigo, faltan: number): HallazgoDeCierre {
  const { uno, varios, que, loVe } = RESTOS[hallazgo];
  const [nombre, pronombre] = faltan === 1 ? [uno, loVe[0]] : [varios, loVe[1]];
  const mensaje = `Hay ${faltan} ${nombre} ${que} que no se nombran aquí (no ${pronombre} ve o pasan de 100).`;
  return { codigo: `${CODIGOS[hallazgo]}_sin_nombrar`, nivel: 'aviso', mensaje, registro: null };
}

/** Un aviso por registro que el operador ve y, por cada clase, uno que cuenta los demás de la empresa. */
function avisosDeUnaClase(
  renglones: readonly RenglonDeRevisionDeSaldos[],
  clase: { hallazgo: Codigo; fechaDeInicio: string },
): HallazgoDeCierre[] {
  const propios = renglones.filter(({ hallazgo }) => hallazgo === clase.hallazgo);
  const avisos = propios.flatMap((renglon): HallazgoDeCierre[] => {
    const { registroId, nombre } = renglon;
    if (nombre === null) return [];
    const mensaje = mensajeDe(renglon, clase.fechaDeInicio);
    return [{ codigo: CODIGOS[clase.hallazgo], nivel: 'aviso', mensaje, registro: { id: registroId, nombre } }];
  });
  const faltan = (propios[0]?.total ?? 0) - avisos.length;
  return faltan > 0 ? [...avisos, restoDe(clase.hallazgo, faltan)] : avisos;
}

/** Las compras anteriores cargadas aparte del saldo y los cortes que no son el día anterior al inicio, sin montos. */
export function hallazgosDeComprasYCortes(
  renglones: readonly RenglonDeRevisionDeSaldos[],
  fechaDeInicio: string,
): HallazgoDeCierre[] {
  const clases: Codigo[] = ['compras_en_ciclo', 'compras_en_bolsa', 'corte_distinto'];
  return clases.flatMap((hallazgo) => avisosDeUnaClase(renglones, { hallazgo, fechaDeInicio }));
}
