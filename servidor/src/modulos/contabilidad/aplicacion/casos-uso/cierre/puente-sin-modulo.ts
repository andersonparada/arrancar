import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';

/** Los puentes de compras, el módulo que los termina de recibir y qué hacer si está apagado. */
export const PUENTES: readonly { rol: RolDeCuenta; modulo: string; nombre: string; siApagado: string }[] = [
  {
    rol: 'puente_compras_de_inventario',
    modulo: 'inventarios',
    nombre: 'Inventarios',
    siApagado: 'Pida a soporte que lo active para recibirlas, o reclasifique el saldo con una partida manual.',
  },
  {
    rol: 'puente_compras_de_activos',
    modulo: 'activos-fijos',
    nombre: 'Activos fijos',
    siApagado:
      'Pida a soporte que lo active y, en «Por capitalizar», capitalice o descarte cada compra; si no lo usará, reclasifique el saldo ' +
      'con una partida manual.',
  },
];

export interface SaldoDePuente {
  puente: (typeof PUENTES)[number];
  encendido: boolean;
  cuenta: string;
  saldoCentavos: number;
}

/**
 * El saldo de un puente cuyo módulo está apagado (decisión 5): pide motivo. Encendido, el módulo informa su puente y la
 * cuadratura dice la diferencia.
 */
export function hallazgoDePuenteSinModulo(saldo: SaldoDePuente): HallazgoDeCierre[] {
  const { puente, encendido, cuenta, saldoCentavos } = saldo;
  if (saldoCentavos === 0 || encendido) return [];
  return [
    {
      codigo: 'puente_sin_modulo',
      nivel: 'pide_motivo',
      mensaje:
        `La cuenta ${cuenta} tiene Q${deCentavos(saldoCentavos)} de compras que nadie terminó de recibir y ` +
        `el módulo ${puente.nombre} está apagado. ${puente.siApagado}`,
    },
  ];
}
