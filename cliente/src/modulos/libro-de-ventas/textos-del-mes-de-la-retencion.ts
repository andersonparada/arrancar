/** Textos de la pregunta «en qué mes se resta» el IVA retenido (LV-9). Los meses llegan ya escritos y en minúscula. */

const inicial = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1);

/** Quién retuvo, para explicar cada opción: clientes privados agentes, el Estado o los demás. */
export type FamiliaDeRetencion = 'privados' | 'estado' | 'otra';

interface Meses {
  factura: string;
  constancia: string;
}

export const OPCIONES_DEL_MES: Record<FamiliaDeRetencion, Record<'factura' | 'constancia', (m: Meses) => string>> = {
  privados: {
    factura: (m) =>
      `${inicial(m.factura)}, el mes de la factura. Es el que pide la ley. Si la SAT la tiene en ${m.constancia}, guarde la constancia por si le preguntan.`,
    constancia: (m) =>
      `${inicial(m.constancia)}, el mes de la constancia. La ley pide el mes de la factura: úselo si su contador se lo indica.`,
  },
  estado: {
    factura: (m) => `${inicial(m.factura)}, el mes de la factura. Úselo solo si su contador se lo pide.`,
    constancia: (m) =>
      `${inicial(m.constancia)}, el mes de la constancia. Es lo normal cuando le vende al Estado, que retiene al tramitar el pago.`,
  },
  otra: {
    factura: (m) => `${inicial(m.factura)}, el mes de la factura. Úselo solo si su contador se lo indica.`,
    constancia: (m) => `${inicial(m.constancia)}, el mes de la constancia.`,
  },
};

export const TEXTOS_DEL_MES = {
  sinFecha: 'Al escribir la fecha de la constancia verá en qué mes se resta.',
  mismoMes: (mes: string) => `Se restará en la declaración de ${mes}.`,
  mesesDistintos: (varias: boolean, m: Meses) =>
    `¿En qué mes resta ${varias ? 'estas retenciones' : 'esta retención'}? La factura es de ${m.factura} y la constancia, de ${m.constancia}.`,
  variasFacturas: (meses: string) => `Esta constancia cubre facturas de ${meses}.`,
  cadaUnaEnSuMes: (detalle: string) => `Cada retención se resta en el mes de su factura: ${detalle}.`,
  queMesRestan: '¿En qué mes restan estas retenciones?',
  opcionCadaUna: (detalle: string) => `Cada una en el mes de su factura: ${detalle}.`,
  opcionTodas: (mes: string, total: string) => `Todas en el mes de la constancia: ${mes}, ${total}.`,
  opcionSegunCorresponde: (detalle: string) => `Cada una en el mes que le corresponde: ${detalle}.`,
  declarado: (mes: string) => `${inicial(mes)} ya está declarado. ¿Qué va a hacer?`,
  declarados: (meses: string) =>
    `${inicial(meses)} ya están declarados. Elija cuál va a rectificar o, con su contador, otro mes.`,
  rectificar: (mes: string) =>
    `Restarla en ${mes} y rectificar. Presente la rectificación en la SAT y declare otra vez ese mes aquí.`,
  rectificarUnaParte: (todos: string, declarados: string) =>
    `Restarla en ${todos} y rectificar ${declarados}. Presente la rectificación en la SAT y declare otra vez aquí.`,
  reabrir: (mes: string) => `Para restarla en ${mes}, primero reabra ese mes. La constancia todavía no se guarda.`,
  sinTocar: (mes: string, declarados: string, pideMotivo: boolean) =>
    `Restarla en ${mes}, sin tocar ${declarados}.${pideMotivo ? ' Escriba por qué.' : ''}`,
  yaReabri: 'Ya reabrí el mes',
  mesesSiguientes: 'Si cambia lo que pasa al mes siguiente, rectifique también los meses que siguen.',
  declaracionSugerida:
    'Si la declaración que le sugiere la SAT trae esta retención en otro mes, quítela de ahí: no la reste dos veces.',
  otroMes: (mes: string) =>
    `${inicial(mes)} no es el mes de la factura ni el de la constancia. Confírmelo con su contador.`,
  saldoInicial: (mesYAnio: string) =>
    `Esta retención es de un documento de ${mesYAnio}, anterior a la fecha de inicio. Antes de restarla en otro mes, confirme con su contador que no se acreditó ya.`,
  antesDeLaFactura: (mes: string) => `No puede restarla antes del mes de la factura (${mes}).`,
  elijaElMes: 'Elija en qué mes restar la retención.',
  escojaElMes: 'Escoja el mes en que la restará.',
  motivo: '¿Por qué la resta en ese mes?',
  faltaMotivo: 'Diga por qué la resta en ese mes.',
  motivoSugerido: (mes: string) => `${inicial(mes)} ya estaba declarado cuando llegó la constancia.`,
  elegirOtro: 'Elegir otro mes',
  volver: 'Volver a las opciones',
  mes: 'Mes en que se resta',
  escoja: 'Escoja el mes',
  leyenda: 'Mes en que se resta',
} as const;
