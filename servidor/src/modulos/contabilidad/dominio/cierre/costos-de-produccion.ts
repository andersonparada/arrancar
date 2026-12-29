import { deCentavosConMiles } from '../../../core/compartido/dominio/centavos.js';
import type { HallazgoDeCierre } from './revision-de-cierre.js';

/** Lo que en un mes se pasó al costo de lo hecho y lo que las cuentas del gasto dicen que se gastó, en centavos. */
export interface PasadoYGastado {
  pasado: number;
  gastado: number;
}

export interface CostosDeProduccionDelMes {
  manoDeObra: PasadoYGastado;
  gastosIndirectos: PasadoYGastado;
}

const excesoDe = (que: string, { pasado, gastado }: PasadoYGastado): string[] =>
  pasado > 0 && pasado > gastado
    ? [
        `${que}: se pasaron Q ${deCentavosConMiles(pasado)} y en las cuentas de gasto de producción hay ` +
          `Q ${deCentavosConMiles(Math.max(gastado, 0))}`,
      ]
    : [];

/**
 * No se puede cargar al producto más de lo que se gastó (`PRODUCCION.md` §10.5): de enero a noviembre avisa y en
 * diciembre además pide motivo para cerrar.
 */
export function hallazgoDeLoPasadoDeMas(costos: CostosDeProduccionDelMes, mes: number): HallazgoDeCierre[] {
  const excesos = [
    ...excesoDe('Mano de obra', costos.manoDeObra),
    ...excesoDe('Gastos indirectos', costos.gastosIndirectos),
  ];
  if (excesos.length === 0) return [];
  return [
    {
      codigo: 'produccion_pasada_de_mas',
      nivel: mes === 12 ? 'pide_motivo' : 'aviso',
      mensaje: `Se pasó al costo de lo hecho más de lo gastado este mes. ${excesos.join('. ')}.`,
    },
  ];
}
