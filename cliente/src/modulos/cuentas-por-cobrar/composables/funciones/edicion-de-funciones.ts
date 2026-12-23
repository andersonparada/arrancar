import type { CambioDeFunciones, Funciones, NombreDeFuncion } from '../../servicios/tipos-de-funciones';

/** Cómo se presenta cada función y qué pasa al apagarla. */
export const TEXTOS_DE_FUNCIONES: Record<NombreDeFuncion, { titulo: string; ayuda: string; alApagar: string }> = {
  caja: {
    titulo: 'Caja con turnos',
    ayuda: 'Cajas con turno, arqueos, movimientos de efectivo y cierre.',
    alApagar:
      'Los turnos y arqueos quedan solo para consulta. Antes debe cerrar los turnos y retirar el efectivo. Si quedan pedidos por cobrar tomados con turno, tendrá que encenderla otra vez para cobrarlos.',
  },
  credito: {
    titulo: 'Venta a crédito',
    ayuda: 'Permite vender con pago a plazo o mixto. Necesita la cartera encendida.',
    alApagar: 'No se podrán hacer ventas nuevas a crédito. Lo que ya se fió se sigue cobrando.',
  },
  cartera: {
    titulo: 'Cartera de clientes',
    ayuda: 'Cobros, recibos, saldos a favor y estado de cuenta de cada cliente.',
    alApagar: 'Solo se puede apagar sin saldos por cobrar ni a favor. También se apaga el crédito.',
  },
  controlDeExistencias: {
    titulo: 'Control de existencias',
    ayuda: 'Descuenta del inventario lo que se vende y calcula el costo.',
    alApagar: 'Lo vendido ya no descuenta existencias. Si hay mercadería se pide un conteo valuado.',
  },
};

/**
 * Sin el módulo Bancos no se puede encender la caja (el servidor lo rechaza igual con `caja_sin_bancos`); una caja ya
 * encendida sí se puede apagar. El crédito necesita la cartera.
 */
export function noSePuedeEncender(nombre: NombreDeFuncion, funciones: Funciones, bancosActivo: boolean): boolean {
  if (nombre === 'credito') return !funciones.cartera;
  return nombre === 'caja' && !bancosActivo && !funciones.caja;
}

/** El texto de ayuda de una función, o por qué no se puede encender. */
export function descripcionDe(nombre: NombreDeFuncion, funciones: Funciones, bancosActivo: boolean): string {
  if (!noSePuedeEncender(nombre, funciones, bancosActivo)) return TEXTOS_DE_FUNCIONES[nombre].ayuda;
  if (nombre === 'credito') return 'Para vender a crédito primero encienda la cartera de clientes.';
  return 'La caja necesita el módulo Bancos: lo que se cobra y se deposita llega a una cuenta bancaria. Pida a soporte que lo active.';
}

export const ORDEN_DE_FUNCIONES: NombreDeFuncion[] = ['caja', 'cartera', 'credito', 'controlDeExistencias'];

/** Cambia una función y mantiene lo que se ve a la vista: sin cartera no hay crédito (el servidor lo valida igual). */
export function conFuncion(funciones: Funciones, nombre: NombreDeFuncion, encendida: boolean): Funciones {
  const nuevas = { ...funciones, [nombre]: encendida };
  return nombre === 'cartera' && !encendida ? { ...nuevas, credito: false } : nuevas;
}

export interface CambiosVistos {
  enciende: NombreDeFuncion[];
  apaga: NombreDeFuncion[];
}

/** Qué se enciende y qué se apaga al pasar de `antes` a `despues`. */
export function cambiosEntre(antes: Funciones, despues: Funciones): CambiosVistos {
  const distintas = ORDEN_DE_FUNCIONES.filter((nombre) => antes[nombre] !== despues[nombre]);
  return {
    enciende: distintas.filter((nombre) => despues[nombre]),
    apaga: distintas.filter((nombre) => !despues[nombre]),
  };
}

/** Aviso de que otra persona cambió las funciones mientras esta pantalla estaba abierta. */
export class FuncionesCambiaron extends Error {
  constructor() {
    super(
      'Otra persona cambió las funciones mientras tenía la pantalla abierta. No se guardó nada: revise y vuelva a elegir.',
    );
  }
}

export const mismasFunciones = (a: Funciones, b: Funciones): boolean =>
  ORDEN_DE_FUNCIONES.every((nombre) => a[nombre] === b[nombre]);

/** Aplica solo lo que el operador eligió (`cambios`) sobre el estado vigente del servidor. */
export function aplicarCambios(vigentes: Funciones, cambios: CambiosVistos): Funciones {
  const encendidas = cambios.enciende.reduce((f, nombre) => conFuncion(f, nombre, true), vigentes);
  return cambios.apaga.reduce((f, nombre) => conFuncion(f, nombre, false), encendidas);
}

export const hayCambios = (cambios: CambiosVistos): boolean => cambios.enciende.length + cambios.apaga.length > 0;

/** Lo que el operador escribe además de los interruptores. */
export interface DatosDelCambio {
  motivo: string;
  conteo: string;
  usuario: string;
  contrasena: string;
  pideConteo: boolean;
  pideSegundaPersona: boolean;
}

export const datosVacios = (): DatosDelCambio => ({
  motivo: '',
  conteo: '',
  usuario: '',
  contrasena: '',
  pideConteo: false,
  pideSegundaPersona: false,
});

/** El cuerpo de la solicitud: el conteo y la segunda persona solo viajan si la pantalla los pidió. */
export function armarCambio(funciones: Funciones, datos: DatosDelCambio): CambioDeFunciones {
  const cambio: CambioDeFunciones = { ...funciones, motivo: datos.motivo.trim() };
  if (datos.pideConteo && datos.conteo.trim()) cambio.conteo = { valor: datos.conteo.trim() };
  if (datos.pideSegundaPersona && datos.usuario.trim()) {
    cambio.segundaPersona = { usuario: datos.usuario.trim(), contrasena: datos.contrasena };
  }
  return cambio;
}

/** Qué datos extra pide el servidor, según el código del error que devolvió. */
export function pedidoPorElError(codigo: string): Partial<Pick<DatosDelCambio, 'pideConteo' | 'pideSegundaPersona'>> {
  if (codigo === 'existencias_sin_conteo') return { pideConteo: true };
  if (codigo === 'autorizacion_requerida') return { pideSegundaPersona: true };
  return {};
}

/** Las líneas del resumen de un cambio, para mostrarlas antes de confirmar. */
export function resumenDeCambios(cambios: CambiosVistos): string[] {
  const apagadas = cambios.apaga.map(
    (nombre) => `Se apaga: ${TEXTOS_DE_FUNCIONES[nombre].titulo}. ${TEXTOS_DE_FUNCIONES[nombre].alApagar}`,
  );
  return [...cambios.enciende.map((nombre) => `Se enciende: ${TEXTOS_DE_FUNCIONES[nombre].titulo}.`), ...apagadas];
}
