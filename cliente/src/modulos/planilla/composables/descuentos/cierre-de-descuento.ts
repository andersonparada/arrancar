import type { ClaseDeDescuento, Descuento } from '../../servicios/descuentos.tipos';

export type AccionDeCierre = 'terminar' | 'anular';

/** La ventana de terminar o anular un descuento: pide el motivo y muestra qué va a pasar. */
export interface EdicionDeCierre {
  abierta: boolean;
  accion: AccionDeCierre;
  descuento: Descuento | null;
  /** Nombre de la persona, para decir a quién le pasa. */
  persona: string;
  motivo: string;
}

export const cierreCerrado = (): EdicionDeCierre => ({
  abierta: false,
  accion: 'terminar',
  descuento: null,
  persona: '',
  motivo: '',
});

export const cierreAbierto = (accion: AccionDeCierre, descuento: Descuento, persona: string): EdicionDeCierre => ({
  abierta: true,
  accion,
  descuento,
  persona,
  motivo: '',
});

export const LARGO_MINIMO_DEL_MOTIVO = 10;
export const LARGO_MAXIMO_DEL_MOTIVO = 300;

/** El motivo debe tener de 10 a 300 letras, igual que lo exige el servidor. */
export function errorDelMotivo(motivo: string): string | null {
  const largo = motivo.trim().length;
  if (largo < LARGO_MINIMO_DEL_MOTIVO) return `Explique el motivo con al menos ${LARGO_MINIMO_DEL_MOTIVO} letras.`;
  if (largo > LARGO_MAXIMO_DEL_MOTIVO) return `El motivo lleva hasta ${LARGO_MAXIMO_DEL_MOTIVO} letras.`;
  return null;
}

export const TEXTOS_DE_CIERRE: Record<AccionDeCierre, { titulo: string; boton: string; exito: string; ayuda: string }> =
  {
    terminar: {
      titulo: 'Terminar el descuento',
      boton: 'Terminar descuento',
      exito: 'Descuento terminado.',
      ayuda: 'Por ejemplo, el juzgado levantó la orden o el acreedor informó que la deuda está pagada.',
    },
    anular: {
      titulo: 'Anular el descuento',
      boton: 'Anular descuento',
      exito: 'Descuento anulado.',
      ayuda: 'Por ejemplo: se registró por error o con datos equivocados.',
    },
  };

/**
 * Mientras PL-8d no esté en main (`planilla.anticipos.tratamiento_de_condonacion`) el sistema no agrega lo perdonado a la
 * planilla ni lo asienta: el texto no debe hacer creer lo contrario (§34.1, decisión 1).
 */
const AYUDA_DE_TERMINAR_CUENTA_POR_COBRAR =
  'Terminar con saldo es perdonar ese saldo al trabajador. Lo perdonado puede ser salario afecto a IGSS e ISR, y el sistema todavía no lo agrega a la planilla: pídale a su contador que lo incluya como ingreso afecto en la próxima planilla. Si la relación termina, primero descuente el saldo en la liquidación. Si el trabajador devolvió el dinero, no lo termine: regístrelo como abono (disponible próximamente). Su contador debe dar de baja la cuenta por cobrar a mano.';

const ES_CUENTA_POR_COBRAR: ClaseDeDescuento[] = ['anticipo', 'deuda_con_el_patrono'];

/** La ayuda del motivo: terminar un anticipo o una deuda con el patrono es perdonar el saldo, no una devolución. */
export function ayudaDelCierre(accion: AccionDeCierre, clase: ClaseDeDescuento | null): string {
  if (accion === 'terminar' && clase !== null && ES_CUENTA_POR_COBRAR.includes(clase)) {
    return AYUDA_DE_TERMINAR_CUENTA_POR_COBRAR;
  }
  return TEXTOS_DE_CIERRE[accion].ayuda;
}
