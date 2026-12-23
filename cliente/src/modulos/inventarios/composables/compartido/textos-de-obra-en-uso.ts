/** Qué hacer cuando un costo o una rebaja toca mercadería de una obra que ya está en uso o se dio de baja. */
export type RegistroSobreObra = 'costo' | 'rebaja';

export const TITULO_DE_OBRA_EN_USO = '¿Y si parte fue a una obra que ya está en uso o se dio de baja?';

const DEL_COSTO = {
  conContabilidad: [
    'El costo se guarda, pero no entra solo al activo ni a la contabilidad. Su contador debe hacer una partida a mano por todo el documento.',
    'La parte de la obra se cuenta una sola vez. Si se suma al activo, regístrela en Activos fijos como «Costo posterior» del activo que ya existe, sin crear otro. En la partida a mano, esa parte va a «Puente de compras de activos», no a la cuenta del activo: si no, quedaría dos veces.',
    'Si su contador la lleva a gasto, o el activo ya se dio de baja, no la registre en Activos fijos.',
    'Si después anula este costo, hay que reversar esa partida y anular también el costo posterior, si lo registró.',
  ],
  sinContabilidad: [
    'El costo se guarda, pero no entra solo al activo.',
    'Si corresponde sumarlo, regístrelo en Activos fijos como «Costo posterior» del activo que ya existe, sin crear otro.',
    'Si el activo ya se dio de baja, no lo registre en Activos fijos.',
    'Si después anula este costo, anule también el costo posterior, si lo registró.',
  ],
};

const NO_COMO_COSTO =
  'No la registre en Activos fijos como un costo: ahí se sumaría en vez de restarse. Consulte a su contador.';

const DE_LA_REBAJA = {
  conContabilidad: [
    'La rebaja se guarda, pero no baja sola el costo del activo ni entra a la contabilidad. Su contador debe hacer una partida a mano por todo el documento.',
    NO_COMO_COSTO,
    'Si después anula la rebaja, hay que reversar esa partida.',
  ],
  sinContabilidad: ['La rebaja se guarda, pero no baja sola el costo del activo.', NO_COMO_COSTO],
};

export function ayudasDeObraEnUso(registro: RegistroSobreObra, conContabilidad: boolean): string[] {
  const textos = registro === 'costo' ? DEL_COSTO : DE_LA_REBAJA;
  return conContabilidad ? textos.conContabilidad : textos.sinContabilidad;
}
