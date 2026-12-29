import { deCentavosConMiles } from '../../../core/compartido/dominio/centavos.js';
import { MES_DE_CIERRE } from '../periodo.js';
import type { HallazgoDeCierre } from './revision-de-cierre.js';

/** Lo que en un mes se pasó al costo de lo hecho y lo que las cuentas del gasto dicen que se gastó, en centavos. */
export interface PasadoYGastado {
  pasado: number;
  gastado: number;
  /** El costo se pasó desde cuentas de administración o de ventas: no hay contra qué compararlo. */
  enOtrosGastos?: boolean;
}

export interface CostosDeProduccionDelMes {
  manoDeObra: PasadoYGastado;
  gastosIndirectos: PasadoYGastado;
  /** Sin cuenta enlazada a la mano de obra no se distingue de los demás gastos: se compara todo junto. */
  manoDeObraSinCuenta?: boolean;
  manoDeObraNoDeducible?: number;
}

const excesoDe = (que: string, { pasado, gastado, enOtrosGastos }: PasadoYGastado): string[] =>
  !enOtrosGastos && pasado > 0 && pasado > gastado
    ? [
        `${que}: se pasaron Q ${deCentavosConMiles(pasado)} y en las cuentas de gasto de producción hay ` +
          `Q ${deCentavosConMiles(Math.max(gastado, 0))}`,
      ]
    : [];

const excesosDe = ({ manoDeObra, gastosIndirectos, manoDeObraSinCuenta }: CostosDeProduccionDelMes): string[] => {
  if (!manoDeObraSinCuenta)
    return [...excesoDe('Mano de obra', manoDeObra), ...excesoDe('Gastos indirectos', gastosIndirectos)];
  return excesoDe('Mano de obra y gastos indirectos', {
    pasado: manoDeObra.pasado + gastosIndirectos.pasado,
    gastado: manoDeObra.gastado + gastosIndirectos.gastado,
    enOtrosGastos: manoDeObra.enOtrosGastos || gastosIndirectos.enOtrosGastos,
  });
};

/**
 * No se puede cargar al producto más de lo que se gastó (`PRODUCCION.md` §10.5): de enero a noviembre avisa y en
 * diciembre además pide motivo para cerrar.
 */
export function hallazgoDeLoPasadoDeMas(costos: CostosDeProduccionDelMes, mes: number): HallazgoDeCierre[] {
  const excesos = excesosDe(costos);
  if (excesos.length === 0) return [];
  return [
    {
      codigo: 'produccion_pasada_de_mas',
      nivel: mes === 12 ? 'pide_motivo' : 'aviso',
      mensaje: `Se pasó al costo de lo hecho más de lo gastado este mes. ${excesos.join('. ')}.`,
    },
  ];
}

const MESES_DEL_CIERRE_DEL_ANIO = [12, MES_DE_CIERRE];

/**
 * Lo que queda en la variación al terminar el año es costo que no llegó al inventario ni a lo vendido; en enero ya no
 * se arregla en su año. Pide motivo.
 */
export function hallazgoDeLaVariacionDeProduccion(centavos: number, mes: number): HallazgoDeCierre[] {
  if (centavos === 0 || !MESES_DEL_CIERRE_DEL_ANIO.includes(mes)) return [];
  return [
    {
      codigo: 'variacion_de_produccion_con_saldo',
      nivel: 'pide_motivo',
      mensaje:
        `La cuenta de variación de producción tiene saldo (Q ${deCentavosConMiles(Math.abs(centavos))}) al cierre del ` +
        'año. Ponga al día los costos en Recetas y producción antes de cerrar.',
    },
  ];
}
