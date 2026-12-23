import type { BaseDeLaCosecha } from './base-de-la-cosecha.js';
import { porcentajeDe, aTexto } from './reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';

/** Lo que se necesita para explicar de dónde sale el tope de un contrato. */
export interface CuentaPorExplicar {
  arrendante: string;
  numero: number;
  producto: string;
  porcentaje: string;
  base: BaseDeLaCosecha;
  anotado: string;
  repartido: string;
  /** Lo cosechado del artículo en todo el ciclo y la parte que no dice de qué parcela salió. */
  cosechadoDelCiclo: string;
  sinParcela: string;
  unidad: string;
  /** Si el contrato cubre algunas de las parcelas del ciclo y no todas. */
  cubreSoloParte: boolean;
}

export interface AvisoDeLaCuenta {
  codigo: 'cuenta_de_la_renta' | 'cosecha_repartida_por_area';
  mensaje: string;
}

/** `60.0000` como `60`; `32.5000` como `32.5`. */
export const cantidadLegible = (cantidad: string): string =>
  cantidad.includes('.') ? cantidad.replace(/\.?0+$/, '') : cantidad;

function avisoDeReparto(cuenta: CuentaPorExplicar, total: string): AvisoDeLaCuenta {
  const { numero, unidad } = cuenta;
  const delCiclo = `${cantidadLegible(cuenta.cosechadoDelCiclo)} ${unidad}`;
  const mensaje =
    cuenta.base === 'area_sembrada'
      ? `La empresa eligió repartir todo por área: de ${delCiclo}, al contrato ${numero} le tocan ${total}.`
      : `De ${delCiclo}, ${cantidadLegible(cuenta.sinParcela)} no dicen de qué parcela salieron y se repartieron por área. ` +
        `Al contrato ${numero} le tocan ${cantidadLegible(cuenta.anotado)} anotados y ${cantidadLegible(cuenta.repartido)} estimados.`;
  return { codigo: 'cosecha_repartida_por_area', mensaje };
}

/**
 * La cuenta del contrato, que es el respaldo para el dueño de la tierra, y el aviso de lo estimado cuando hubo cosecha
 * repartida por área y el contrato cubre solo parte de las parcelas del ciclo.
 */
export function avisosDeLaCuenta(cuenta: CuentaPorExplicar): AvisoDeLaCuenta[] {
  const enBase = cantidadEnDiezmilesimas(cuenta.anotado) + cantidadEnDiezmilesimas(cuenta.repartido);
  const rotulo = `${cuenta.arrendante}, contrato ${cuenta.numero}`;
  if (enBase === 0n) return [{ codigo: 'cuenta_de_la_renta', mensaje: `${rotulo}: no hay cosecha en sus parcelas.` }];
  const total = cantidadLegible(aTexto(enBase));
  const tope = cantidadLegible(aTexto(porcentajeDe(cuenta.porcentaje, enBase)));
  const explicacion: AvisoDeLaCuenta = {
    codigo: 'cuenta_de_la_renta',
    mensaje:
      `${rotulo}, ${cuenta.producto}: anotado en sus parcelas ${cantidadLegible(cuenta.anotado)} + repartido por área ` +
      `${cantidadLegible(cuenta.repartido)} = ${total}; el ${cantidadLegible(cuenta.porcentaje)} % es ${tope}.`,
  };
  const estimada = cuenta.cubreSoloParte && cantidadEnDiezmilesimas(cuenta.repartido) > 0n;
  return estimada ? [explicacion, avisoDeReparto(cuenta, total)] : [explicacion];
}
