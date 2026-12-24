import type { BaseDeLaCosecha } from './base-de-la-cosecha.js';
import type { CosechadoDeDiasMixtos } from './cosechas-por-contrato.js';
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
  /** Lo de los días en que el contrato mandaba en algunas parcelas del ciclo y no en todas. */
  diasMixtos: CosechadoDeDiasMixtos;
  unidad: string;
}

export interface AvisoDeLaCuenta {
  codigo: 'cuenta_de_la_renta' | 'cosecha_repartida_por_area';
  mensaje: string;
}

/** `60.0000` como `60`; `32.5000` como `32.5`. */
export const cantidadLegible = (cantidad: string): string =>
  cantidad.includes('.') ? cantidad.replace(/\.?0+$/, '') : cantidad;

function avisoDeReparto(cuenta: CuentaPorExplicar): AvisoDeLaCuenta {
  const { numero, unidad, diasMixtos } = cuenta;
  const delDia = `${cantidadLegible(diasMixtos.cosechado)} ${unidad}`;
  const anotado = cantidadEnDiezmilesimas(diasMixtos.anotado);
  const total = cantidadLegible(aTexto(anotado + cantidadEnDiezmilesimas(diasMixtos.repartido)));
  const mensaje =
    cuenta.base === 'area_sembrada'
      ? `La empresa eligió repartir todo por área: de ${delDia}, al contrato ${numero} le tocan ${total}.`
      : `De ${delDia}, ${cantidadLegible(diasMixtos.sinParcela)} no dicen de qué parcela salieron y se repartieron por área. ` +
        `Al contrato ${numero} le tocan ${cantidadLegible(diasMixtos.anotado)} anotados y ${cantidadLegible(diasMixtos.repartido)} estimados.`;
  return { codigo: 'cosecha_repartida_por_area', mensaje };
}

/**
 * La cuenta del contrato, que es el respaldo para el dueño de la tierra, y el aviso de lo estimado cuando hubo cosecha
 * repartida por área en días en que el contrato mandaba solo en parte de las parcelas del ciclo.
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
  const estimada = cantidadEnDiezmilesimas(cuenta.diasMixtos.repartido) > 0n;
  return estimada ? [explicacion, avisoDeReparto(cuenta)] : [explicacion];
}
