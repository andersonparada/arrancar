import { describe, expect, it } from 'vitest';
import type { CasoDeOrigen, LigaDeMovimiento } from '../../servicios/movimientos.api';
import { motivoSinCasilla } from '../cheques/avisos-de-cheque';
import { explicacionDeLiga, type AccesoALigas } from './ligas-de-movimiento';

const TODO: AccesoALigas = { moduloActivo: () => true, puede: () => true };
const APAGADO: AccesoALigas = { moduloActivo: () => false, puede: () => true };
const SUELTA = { marcadaParaModulo: null, puedeAnular: false, esCheque: true };

const NOMBRES: Record<string, string> = {
  'cuentas-por-pagar': 'Cuentas por pagar',
  'cuentas-por-liquidar': 'Cuentas por liquidar',
  'caja-chica': 'Caja chica',
};

const MARCADO = 'Ya está marcado en una conciliación';
const DESMARQUE = 'Si la marca es un error, desmárquelo en la conciliación.';

/** Cada fila: el caso, su módulo, el texto con el módulo activo y, si cambia, lo que agrega con él apagado. */
const CASOS: [CasoDeOrigen, string, string, string?][] = [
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
  ],
  [
    'anticipo_liquidado',
    'cuentas-por-liquidar',
    'Es la entrega de un anticipo ya liquidado. Para anularlo, reábralo primero en Cuentas por liquidar.',
  ],
  [
    'fondo_no_asignado',
    'caja-chica',
    'Lo generó Caja chica, en un fondo que usted no tiene asignado. Pida a quien lo lleva que lo revise en Caja chica.',
  ],
  ['fondo_cerrado', 'caja-chica', 'Es de un fondo de Caja chica ya cerrado: no se anula.'],
  [
    'fondo_disminucion',
    'caja-chica',
    'Es una disminución de un fondo de Caja chica: no se anula. Se corrige desde Caja chica.',
  ],
  [
    'fondo_usado',
    'caja-chica',
    'Es dinero entregado a un fondo de Caja chica que ya tiene movimientos: no se anula. Para devolverlo, disminuya o cierre el fondo en Caja chica.',
  ],
  [
    'fondo_aumento_sin_saldo',
    'caja-chica',
    'Es un aumento de un fondo de Caja chica: no se anula, porque el fondo quedaría sin monto o sin efectivo suficiente.',
  ],
  [
    'reposicion_cobrada',
    'caja-chica',
    `${MARCADO}: su reposición de Caja chica no se anula. Si sobra dinero en el fondo, disminúyalo en Caja chica. ${DESMARQUE}`,
  ],
  [
    'reposicion_sin_efectivo',
    'caja-chica',
    'Es una reposición de Caja chica: no se anula, porque el efectivo del fondo no alcanza para cubrir sus comprobantes. Revíselo en Caja chica.',
  ],
];

const ligaDe = (caso: CasoDeOrigen, modulo: string): LigaDeMovimiento => ({
  modulo,
  clase: 'origen',
  situacion: caso.includes('cobrad') ? 'cobrado' : 'vigente',
  caso,
  documentos: [],
});

describe('lo generado por un módulo que no se anula', () => {
  it.each(CASOS.map(([caso, modulo, texto, paraQue]) => ({ caso, modulo, texto, paraQue })))(
    '$caso, con el módulo activo y sin él',
    ({ caso, modulo, texto, paraQue }) => {
      const liga = ligaDe(caso, modulo);
      const nombre = NOMBRES[modulo]!;
      const apagado = paraQue
        ? `${texto} ${paraQue}, pida a soporte que active ${nombre}.`
        : `Lo generó ${nombre}, que hoy no está activo. Para cambiarlo, pida a soporte que lo active. Después anúlelo desde ${nombre}.`;

      expect(explicacionDeLiga(liga, SUELTA, TODO)).toBe(texto);
      expect(explicacionDeLiga(liga, SUELTA, APAGADO)).toBe(apagado);
      expect(`${texto} ${apagado}`).not.toContain('Reaplicar');
    },
  );

  it('es también el motivo por el que Cheques caducos no pone casilla', () => {
    const cheque = {
      moduloDeOrigen: 'caja-chica',
      puedeAnular: false,
      ligas: [ligaDe('fondo_cerrado', 'caja-chica')],
    };

    expect(motivoSinCasilla(cheque, TODO)).toBe('Es de un fondo de Caja chica ya cerrado: no se anula.');
  });
});
