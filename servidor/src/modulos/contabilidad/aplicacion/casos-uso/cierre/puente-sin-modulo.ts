import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';

/** Los puentes de compras y el módulo que las termina de recibir. */
export const PUENTES: readonly { rol: RolDeCuenta; modulo: string; nombre: string; avisaEncendido: boolean }[] = [
  { rol: 'puente_compras_de_inventario', modulo: 'inventarios', nombre: 'Inventarios', avisaEncendido: false },
  // Activos fijos todavía no informa su puente.
  { rol: 'puente_compras_de_activos', modulo: 'activos-fijos', nombre: 'Activos fijos', avisaEncendido: true },
];

export interface SaldoDePuente {
  puente: (typeof PUENTES)[number];
  encendido: boolean;
  cuenta: string;
  saldoCentavos: number;
}

const MOTIVOS = {
  apagado: (nombre: string) =>
    `el módulo ${nombre} está apagado. Pida a soporte que lo active para recibirlas, o reclasifique el saldo con una partida manual.`,
  encendido: (nombre: string) =>
    `el módulo ${nombre} todavía no las informa. Revise o reclasifique el saldo con una partida manual.`,
};

/** El saldo de un puente que ningún módulo informó (decisión 5). No bloquea el cierre. */
export function hallazgoDePuenteSinModulo(saldo: SaldoDePuente): HallazgoDeCierre[] {
  const { puente, encendido, cuenta, saldoCentavos } = saldo;
  if (saldoCentavos === 0 || (encendido && !puente.avisaEncendido)) return [];
  const motivo = MOTIVOS[encendido ? 'encendido' : 'apagado'](puente.nombre);
  return [
    {
      codigo: 'puente_sin_modulo',
      nivel: encendido ? 'aviso' : 'pide_motivo',
      mensaje: `La cuenta ${cuenta} tiene Q${deCentavos(saldoCentavos)} de compras que nadie terminó de recibir y ${motivo}`,
    },
  ];
}
