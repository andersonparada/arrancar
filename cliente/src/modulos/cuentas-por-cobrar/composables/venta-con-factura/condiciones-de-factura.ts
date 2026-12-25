/** Lógica pura: por qué no hay ninguna forma de pago que ofrecer, y qué hacer. */
export interface SinCondicion {
  cambiaria: boolean;
  creditoEncendido: boolean;
  puedeFiar: boolean;
}

/** Qué pedir para poder fiar, y a quién. */
function paraFiar({ creditoEncendido, puedeFiar }: SinCondicion): string {
  const permiso = 'el permiso de vender al crédito';
  if (creditoEncendido) return `Pida a quien administra su cuenta ${permiso}`;
  const encender = 'Pida a quien administra su cuenta que encienda la función Crédito';
  return puedeFiar ? encender : `${encender} y le dé ${permiso}`;
}

/** Solo se pregunta cuando no quedó ninguna condición: en ese caso quien registra no puede fiar. */
export function motivoSinCondicion(caso: SinCondicion): string {
  if (caso.cambiaria) {
    return `La factura cambiaria se registra al crédito y usted no puede fiar. ${paraFiar(caso)}.`;
  }
  return `En la venta directa con la caja encendida no se recibe dinero y usted no puede fiar. ${paraFiar(caso)}, o registre la venta en otra caja.`;
}
