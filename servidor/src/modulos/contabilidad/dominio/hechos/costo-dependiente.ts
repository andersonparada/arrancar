/**
 * Lo que puede depender de un documento que se cancela (CT-ORI): un costo que otro módulo le cargó. Está vigente si hay un
 * evento de alta sin su evento de baja; se mira en el registro de eventos, nunca en las tablas del otro módulo.
 */
export interface CostoDependiente {
  /** El evento que asigna el costo. */
  alta: string;
  /** El evento que lo anula. */
  baja: string;
  /** El dato que une el alta con su baja. */
  llave: string;
  /** Con qué dato se busca el alta; sin él, por el documento del origen. */
  porDato?: { llave: string; valor: string };
  /** En línea quien lo anula publica después de la cancelación (y la base ya protege): solo se revisa al reprocesar. */
  soloEnReproceso?: boolean;
}

/** El costo de una compra o de un movimiento que Cultivos asignó a un ciclo o a la bolsa. */
export const COSTO_ASIGNADO_A_CULTIVOS: CostoDependiente = {
  alta: 'cultivos.costo_asignado',
  baja: 'cultivos.asignacion_anulada',
  llave: 'asignacionId',
};

/** La depreciación de un mes que Cultivos cargó a sus ciclos o a la bolsa. */
export const cargosDeDepreciacionDelMes = (periodo: string): CostoDependiente => ({
  alta: 'cultivos.depreciacion_cargada',
  baja: 'cultivos.cargo_de_depreciacion_anulado',
  llave: 'cargoId',
  porDato: { llave: 'mes', valor: periodo },
  soloEnReproceso: true,
});
