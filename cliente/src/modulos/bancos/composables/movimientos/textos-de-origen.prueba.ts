import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CasoDeOrigen, LigaDeMovimiento } from '../../servicios/movimientos.api';
import { motivoSinCasilla } from '../cheques/avisos-de-cheque';
import { detallesDeAvisos } from '../cheques/avisos-de-cheque';
import { detallesDeNota } from '../notas/detalles-de-nota';
import type { Movimiento } from '../../servicios/movimientos.api';
import { explicacionDeLiga, type AccesoALigas } from './ligas-de-movimiento';

const TODO: AccesoALigas = { moduloActivo: () => true, puede: () => true };
const APAGADO: AccesoALigas = { moduloActivo: () => false, puede: () => true };
const SUELTA = { marcadaParaModulo: null, puedeAnular: false, esCheque: true };

const NOMBRES: Record<string, string> = {
  'cuentas-por-pagar': 'Cuentas por pagar',
  'cuentas-por-liquidar': 'Cuentas por liquidar',
  'caja-chica': 'Caja chica',
  'cuentas-por-cobrar': 'Ventas y cobros',
  planilla: 'Planilla',
};

const MARCADO = 'Ya está marcado en una conciliación';
const DESMARQUE = 'Si la marca es un error, desmárquelo en la conciliación.';

/** Con el módulo apagado y nada más que pedir: el mismo texto. */
const IGUAL = '';
/** Con el módulo apagado, solo el aviso general. */
const GENERAL = null;

/** Cada fila: el caso, su módulo, el texto con el módulo activo y lo que pasa con él apagado. */
const CASOS: [CasoDeOrigen, string, string, string | null][] = [
  [
    'retiro_cobrado',
    'cuentas-por-pagar',
    `${MARCADO}: su retiro de efectivo no se anula. Deposite el efectivo que sobre y liquide el retiro en Cuentas por pagar. ${DESMARQUE}`,
    'Para liquidarlo',
  ],
  [
    'retiro_cobrado_liquidado',
    'cuentas-por-pagar',
    `${MARCADO} y su retiro de efectivo ya está liquidado: no se anula. Si la liquidación tiene un error, reabra el retiro en Cuentas por pagar. ${DESMARQUE}`,
    'Para reabrirlo',
  ],
  [
    'anticipo_cobrado',
    'cuentas-por-liquidar',
    `${MARCADO}: su anticipo no se anula; se liquida en Cuentas por liquidar. ${DESMARQUE}`,
    'Para liquidarlo',
  ],
  [
    'anticipo_cobrado_liquidado',
    'cuentas-por-liquidar',
    `${MARCADO} y su anticipo ya está liquidado: no se anula. Si la liquidación tiene un error, reabra el anticipo en Cuentas por liquidar. ${DESMARQUE}`,
    'Para reabrirlo',
  ],
  [
    'anticipo_con_gastos',
    'cuentas-por-liquidar',
    'Es la entrega de un anticipo con gastos. Para anularlo, quite primero los gastos en Cuentas por liquidar.',
    GENERAL,
  ],
  [
    'anticipo_liquidado',
    'cuentas-por-liquidar',
    'Es la entrega de un anticipo ya liquidado. Para anularlo, reábralo primero en Cuentas por liquidar.',
    GENERAL,
  ],
  [
    'fondo_no_asignado',
    'caja-chica',
    'Lo generó Caja chica, en un fondo que usted no tiene asignado. Pida a quien lo lleva que lo revise en Caja chica.',
    GENERAL,
  ],
  ['fondo_cerrado', 'caja-chica', 'Es de un fondo de Caja chica ya cerrado: no se anula.', IGUAL],
  [
    'fondo_disminucion',
    'caja-chica',
    'Es una disminución de un fondo de Caja chica: no se anula. Se corrige desde Caja chica.',
    'Para corregirla',
  ],
  [
    'fondo_apertura_cobrada',
    'caja-chica',
    'El banco ya pagó la apertura de este fondo: no se anula. Cierre el fondo y deposite el efectivo.',
    'Para cerrar el fondo',
  ],
  [
    'fondo_aumento_cobrado',
    'caja-chica',
    'El banco ya pagó este aumento: no se anula. Disminuya el fondo y deposite el efectivo.',
    'Para disminuir el fondo',
  ],
  [
    'fondo_usado',
    'caja-chica',
    'Es dinero entregado a un fondo de Caja chica que ya tiene movimientos: no se anula. Para devolverlo, disminuya o cierre el fondo en Caja chica.',
    'Para disminuirlo o cerrarlo',
  ],
  [
    'fondo_aumento_sin_saldo',
    'caja-chica',
    'Es un aumento de un fondo de Caja chica: no se anula, porque el fondo quedaría sin monto o sin efectivo suficiente.',
    'Para revisarlo',
  ],
  [
    'reposicion_cobrada',
    'caja-chica',
    `${MARCADO}: su reposición de Caja chica no se anula. Si sobra dinero en el fondo, disminúyalo en Caja chica. ${DESMARQUE}`,
    'Para disminuir el fondo',
  ],
  [
    'reposicion_sin_efectivo',
    'caja-chica',
    'Es una reposición de Caja chica: no se anula, porque el efectivo del fondo no alcanza para cubrir sus comprobantes. Revíselo en Caja chica.',
    'Para revisarlo',
  ],
  [
    'deposito_de_caja',
    'cuentas-por-cobrar',
    'Confirmó el depósito de una caja de Ventas y cobros: no se anula. Si el depósito está dos veces en Bancos, anule la nota que no confirmó ninguna caja.',
    IGUAL,
  ],
  [
    'pago_sustituto',
    'cuentas-por-pagar',
    'Es el pago que sustituyó a un cheque de apertura anulado. Para cambiarlo, deshaga primero la decisión en «Cheques de apertura anulados», de Cuentas por pagar.',
    'Para deshacerla',
  ],
  [
    'retiro_de_planilla_liquidado',
    'planilla',
    'Es de un retiro de efectivo de Planilla ya liquidado: no se anula.',
    IGUAL,
  ],
  [
    'revisar_en_planilla',
    'planilla',
    'Lo generó Planilla: aquí no se cambia. Si hay un error, pida a quien lleva la planilla que lo revise en Planilla.',
    'Para revisarlo',
  ],
];

const ligaDe = (caso: CasoDeOrigen, modulo: string): LigaDeMovimiento => ({
  modulo,
  clase: 'origen',
  situacion: caso.includes('cobrad') ? 'cobrado' : 'vigente',
  caso,
  documentos: [],
});

function textoApagado(texto: string, modulo: string, paraQue: string | null): string {
  if (paraQue === IGUAL) return texto;
  const nombre = NOMBRES[modulo]!;
  if (paraQue === GENERAL) {
    return `Para cambiar este movimiento, pida a soporte que active ${nombre}: lo generó o lo marcó ese módulo.`;
  }
  return `${texto} ${paraQue}, pida a soporte que active ${nombre}.`;
}

/** Los avisos en la nota, en las dos tarjetas de cheque (lista y chequera) y en Cheques caducos. */
function enLasPantallas(liga: LigaDeMovimiento, acceso: AccesoALigas) {
  const nota = {
    ligas: [liga],
    moduloDeOrigen: liga.modulo,
    marcadaParaModulo: null,
    puedeAnular: false,
    desglose: [],
    interesBruto: null,
    tipo: 'debito',
    moneda: 'GTQ',
  } as unknown as Movimiento;
  const cheque = { moduloDeOrigen: liga.modulo, puedeAnular: false, ligas: [liga] };
  const avisos = (detalles: { etiqueta: string; valor: string }[]) =>
    detalles.filter(({ etiqueta }) => etiqueta === 'Aviso' || etiqueta === 'Nota').map(({ valor }) => valor);
  return [
    avisos(detallesDeNota(nota, acceso)),
    avisos(detallesDeAvisos(cheque, acceso)),
    [motivoSinCasilla(cheque, acceso)],
  ];
}

describe('lo generado por un módulo que no se anula', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it.each(CASOS.map(([caso, modulo, texto, paraQue]) => ({ caso, modulo, texto, paraQue })))(
    '$caso, con el módulo activo y sin él',
    ({ caso, modulo, texto, paraQue }) => {
      const liga = ligaDe(caso, modulo);
      const apagado = textoApagado(texto, modulo, paraQue);

      expect(explicacionDeLiga(liga, SUELTA, TODO)).toBe(texto);
      expect(explicacionDeLiga(liga, SUELTA, APAGADO)).toBe(apagado);
      expect(enLasPantallas(liga, TODO)).toEqual([[texto], [texto], [texto]]);
      expect(enLasPantallas(liga, APAGADO)).toEqual([[apagado], [apagado], [apagado]]);
      expect(apagado).not.toContain('Después anúlelo');
      if (!caso.startsWith('pago_cobrado')) expect(`${texto} ${apagado}`).not.toContain('Reaplicar');
    },
  );

  it('sin caso, con el módulo apagado dice cómo anularlo desde él, porque la salida existe', () => {
    const liga: LigaDeMovimiento = { modulo: 'planilla', clase: 'origen', situacion: 'vigente', documentos: [] };

    expect(explicacionDeLiga(liga, SUELTA, APAGADO)).toBe(
      'Lo generó Planilla, que hoy no está activo. Para cambiarlo, pida a soporte que lo active. Después anúlelo desde Planilla.',
    );
  });
});
