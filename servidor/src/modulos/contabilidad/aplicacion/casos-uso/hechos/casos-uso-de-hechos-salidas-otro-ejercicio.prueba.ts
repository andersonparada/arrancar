import { beforeEach, describe, expect, it } from 'vitest';
import type { EventoRegistrado } from '../../../../core/contratos/core.contratos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { InicioContable } from '../../../dominio/inicio.js';
import {
  aControl,
  armarEscenarioDeLaPuente,
  operador,
  compraDeActivo,
  controlAnulado,
  descarte,
  devolucion,
  facturaDeActivo,
  notaMarcada,
  type EscenarioDeLaPuente,
} from '../../../pruebas/escenario-de-salidas-de-la-puente.soporte.js';

/** CT-ORI-g, «Otro ejercicio»: salidas y vueltas en años posteriores al de la compra, según la historia de la línea. */
let e: EscenarioDeLaPuente;

beforeEach(async () => {
  e = await armarEscenarioDeLaPuente();
});

const resultadosDe = (ejercicio: number) => ({
  gasto: e.saldo(e.cuentas.gasto, ejercicio),
  recuperacion: e.saldo(e.cuentas.recuperacion, ejercicio),
  ajustes: e.saldo(e.cuentas.ajustes, ejercicio),
});

/** El descarte número `n` de la línea y, con `hasta`, su devolución. */
const idaYVuelta = (n: number, fecha: string, hasta?: string): EventoRegistrado[] => {
  const descarteId = `descarte-${n}`;
  const ida = descarte({ descarteId, fecha });
  return hasta ? [ida, devolucion({ descarteId, fecha: hasta })] : [ida];
};

/** Las dos formas de enlazar los ajustes: una cuenta de resultados (la del escenario) o una de balance. */
const enlazarAjustes = async (tipo: 'resultados' | 'balance') => {
  if (tipo === 'resultados') return;
  const cuenta = await e.crearDetalle({ codigo: '1.2', nombre: 'Ajustes en el balance' });
  e.enlaces.enlazar('ajustes_de_ejercicios_anteriores', cuenta.id);
  e.cuentas.ajustes = cuenta.id;
};

describe('descartar y devolver una compra de 2026 en los años siguientes', () => {
  beforeEach(async () => {
    await e.avisar(facturaDeActivo());
  });

  it('descartada en 2026, devuelta en 2027 y descartada en 2027: otra vez al gasto', async () => {
    await e.avisar(...idaYVuelta(1, '2026-05-02', '2027-01-10'), ...idaYVuelta(2, '2027-02-10'));

    expect(resultadosDe(2026)).toEqual({ gasto: 100_000, recuperacion: 0, ajustes: 0 });
    expect(resultadosDe(2027)).toEqual({ gasto: 100_000, recuperacion: -100_000, ajustes: 0 });
    expect(e.saldo(e.cuentas.puente)).toBe(0);
  });

  it.each(['resultados', 'balance'] as const)(
    'todo dentro de los años siguientes va y vuelve por ajustes (enlazada a una cuenta de %s)',
    async (tipo) => {
      await enlazarAjustes(tipo);
      await e.avisar(...idaYVuelta(1, '2027-01-10', '2027-02-10'), ...idaYVuelta(2, '2027-03-10'));

      expect(resultadosDe(2027)).toEqual({ gasto: 0, recuperacion: 0, ajustes: 100_000 });

      await e.avisar(devolucion({ descarteId: 'descarte-2', fecha: '2028-01-10' }), ...idaYVuelta(3, '2028-02-10'));

      expect(resultadosDe(2028)).toEqual({ gasto: 0, recuperacion: 0, ajustes: 0 });
      expect(e.saldo(e.cuentas.ajustes)).toBe(100_000);
      expect(e.saldo(e.cuentas.puente)).toBe(0);
    },
  );

  it('«ya está en los saldos iniciales» entre dos descartes como gasto no cambia la historia', async () => {
    await e.avisar(...idaYVuelta(1, '2026-05-02', '2027-01-10'));
    await e.avisar(
      descarte({ descarteId: 'descarte-2', fecha: '2027-01-11', causa: 'saldos_iniciales', conceptoDeGastoId: null }),
      devolucion({ descarteId: 'descarte-2', fecha: '2027-01-12' }),
      ...idaYVuelta(3, '2027-01-13'),
    );

    expect(resultadosDe(2027)).toEqual({ gasto: 100_000, recuperacion: -100_000, ajustes: 0 });
    expect(e.saldo(e.cuentas.transitoria)).toBe(0);
  });
});

describe('una nota de crédito marcada de diciembre, descartada en enero', () => {
  const nota = { documentoId: 'doc-nc', lineaId: 'linea-nc', esNotaDeCredito: true };
  const datos = compraDeActivo({ ...nota, emisionDeLaFacturaAfectada: '2026-12-01' });
  const descartada = (n: number, fecha: string) => descarte({ ...datos, descarteId: `descarte-${n}`, fecha });
  const devuelta = (n: number, fecha: string) => devolucion({ ...datos, descarteId: `descarte-${n}`, fecha });

  beforeEach(async () => {
    await e.avisar(notaMarcada('2026-12-10'), descartada(1, '2027-01-05'));
    expect(resultadosDe(2027)).toEqual({ gasto: 0, recuperacion: -100_000, ajustes: 0 });
  });

  it('devuelta el mismo año sale de otros ingresos', async () => {
    await e.avisar(devuelta(1, '2027-02-05'));

    expect(resultadosDe(2027)).toEqual({ gasto: 0, recuperacion: 0, ajustes: 0 });
  });

  it('devuelta en otro año carga ajustes y, descartada otra vez, los abona', async () => {
    await e.avisar(devuelta(1, '2028-01-05'));
    expect(resultadosDe(2028)).toEqual({ gasto: 0, recuperacion: 0, ajustes: 100_000 });

    await e.avisar(descartada(2, '2028-02-05'));

    expect(resultadosDe(2028)).toEqual({ gasto: 0, recuperacion: 0, ajustes: 0 });
  });
});

describe('la nota de una factura del libro anterior a la fecha de inicio de la empresa', () => {
  const INICIO = '2027-02-01';
  const datos = compraDeActivo({
    documentoId: 'doc-nc',
    lineaId: 'linea-nc',
    esNotaDeCredito: true,
    emisionDeLaFacturaAfectada: '2026-12-20',
  });

  beforeEach(async () => {
    e.carga.estado = { fechaDeInicio: INICIO, cerrada: true };
    const inicio = InicioContable.crear(Identificador.desde(operador.empresaId), {
      ...(await e.inicios.obtener())!.instantanea(),
      fecha: INICIO,
    });
    await e.inicios.guardar(inicio);
    await e.avisar(notaMarcada('2027-02-10'));
  });

  it.each([
    ['descartada como gasto', descarte({ ...datos, fecha: '2027-03-05' })],
    ['llevada a un bien de control', aControl({ clave: 'costo-nc', fecha: '2027-03-05', compra: datos })],
  ])('%s, rebaja el gasto: se cargó en el año de la fecha de efecto', async (_, salida) => {
    await e.avisar(salida);

    expect(resultadosDe(2027)).toEqual({ gasto: -100_000, recuperacion: 0, ajustes: 0 });
  });
});

describe('salidas por partes, sin crédito fiscal', () => {
  const linea = { costoCentavos: 112_000, ivaNoAcreditableCentavos: 12_000 };
  const parte = compraDeActivo({ costoCentavos: 44_800, ivaNoAcreditableCentavos: 4_800 });
  const entera = compraDeActivo(linea);

  it('al gasto solo lo que la línea abonó este año; el resto a ajustes, y así vuelve', async () => {
    e.enlaces.enlazar('iva_no_acreditable', e.cuentas.ivaNoAcreditable);
    await e.avisar(facturaDeActivo('2026-03-10', linea));
    await e.avisar(
      aControl({ clave: 'control-1', fecha: '2026-05-02', compra: parte }),
      controlAnulado({ clave: 'control-1', fecha: '2027-01-10', compra: parte }),
    );
    expect(resultadosDe(2027)).toEqual({ gasto: 0, recuperacion: -44_800, ajustes: 0 });

    await e.avisar(descarte({ ...entera, fecha: '2027-02-10' }));

    expect(resultadosDe(2027)).toEqual({ gasto: 40_000, recuperacion: -44_800, ajustes: 67_200 });
    expect(e.saldo(e.cuentas.ivaNoAcreditable, 2027)).toBe(4_800);
    expect(e.saldo(e.cuentas.puente)).toBe(0);

    await e.avisar(devolucion({ ...entera, fecha: '2028-01-10' }));

    expect(resultadosDe(2028)).toEqual({ gasto: 0, recuperacion: -44_800, ajustes: -67_200 });
    expect(e.saldo(e.cuentas.puente)).toBe(112_000);
  });
});
