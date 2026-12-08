import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ChequeAnulado, PagoSustitutoPosible } from '../../servicios/tipos-de-cheques-anulados';
import {
  ayudaDelDocumentoDelPago,
  TEXTO_DE_NO_SE_DEBE,
  textoDePrescripcion,
  textosPendientesDeCotejo,
} from '../../textos-de-cheques-de-apertura';
import {
  descarteVacio,
  erroresDeDescartar,
  opcionesDeModulosDePago,
  erroresDeReconocer,
  montoDistinto,
  nombreDelCheque,
  opcionesDePagosSustitutos,
  opcionesDeProveedoresElegibles,
  pedidoDeDescartar,
  pedidoDeReconocer,
  reconocerVacio,
} from './edicion-de-decision';

beforeEach(() => setActivePinia(createPinia()));

const cheque: ChequeAnulado = {
  movimientoId: 'm1',
  inversoId: 'i1',
  cuentaBancariaId: 'c1',
  numeroDeCheque: '1024',
  fecha: '2026-01-10',
  monto: '1500.00',
  beneficiario: 'Ferretería El Sol',
  fechaDelInverso: '2026-02-01',
};
const pago = (extra: Partial<PagoSustitutoPosible> = {}): PagoSustitutoPosible => ({
  movimientoId: 'p1',
  tipo: 'cheque',
  numero: '55',
  fecha: '2026-03-01',
  monto: '1500.00',
  beneficiario: 'Ferretería El Sol',
  cuentaBancariaId: 'c1',
  delMismoBeneficiario: true,
  ...extra,
});
const descarte = (extra: Partial<ReturnType<typeof descarteVacio>>) => ({
  ...descarteVacio(),
  cheque,
  motivo: 'Se pagó',
  ...extra,
});

describe('reconocer', () => {
  it('pide proveedor y naturaleza, y dice cómo corregir', () => {
    const errores = erroresDeReconocer(reconocerVacio());
    expect(errores.proveedorId).toMatch(/regístrelo/i);
    expect(errores.naturaleza).toBeDefined();
  });

  it('arma el pedido con el número en blanco como nulo', () => {
    const pedido = pedidoDeReconocer({ ...reconocerVacio(), proveedorId: 'v1', naturaleza: 'socio', numero: ' ' });
    expect(pedido).toEqual({
      proveedorId: 'v1',
      naturaleza: 'socio',
      tipo: 'factura',
      numero: null,
      observaciones: null,
    });
  });
});

describe('descartar', () => {
  it('prescrita exige una fecha entre el inverso y hoy', () => {
    const e = descarte({ causa: 'prescrita' });
    expect(erroresDeDescartar(e, '2026-11-29').fecha).toMatch(/Indique/);
    expect(erroresDeDescartar({ ...e, fecha: '2026-01-31' }, '2026-11-29').fecha).toMatch(/entre el/);
    expect(erroresDeDescartar({ ...e, fecha: '2026-12-01' }, '2026-11-29').fecha).toMatch(/entre el/);
    expect(erroresDeDescartar({ ...e, fecha: '2026-02-01' }, '2026-11-29')).toEqual({});
  });

  it('ya pagada con Bancos pide el movimiento; en efectivo, módulo, documento y fecha', () => {
    const e = descarte({ causa: 'ya_pagada' });
    expect(erroresDeDescartar(e, '2026-11-29').movimientoDePagoId).toBeDefined();
    const efectivo = Object.keys(erroresDeDescartar({ ...e, medio: 'efectivo' }, '2026-11-29'));
    expect(efectivo).toEqual(['moduloDelPago', 'documentoDelPagoId', 'fecha']);
  });

  it('en efectivo el documento debe ser un código válido y los módulos son los activos', () => {
    const e = descarte({ causa: 'ya_pagada', medio: 'efectivo', moduloDelPago: 'caja-chica', fecha: '2026-02-01' });
    expect(erroresDeDescartar({ ...e, documentoDelPagoId: 'CC-0012' }, '2026-11-29').documentoDelPagoId).toMatch(
      /válido/,
    );
    const bueno = { ...e, documentoDelPagoId: '0b9e6a52-5d1e-4a54-9d6a-3f7c1f0a8e11' };
    expect(erroresDeDescartar(bueno, '2026-11-29')).toEqual({});
    expect(opcionesDeModulosDePago((c) => c !== 'inventarios').map((o) => o.valor)).toEqual([
      'activos-fijos',
      'caja-chica',
      'cuentas-por-liquidar',
    ]);
  });

  it('pagada antes del corte pide proveedor y naturaleza; el motivo siempre', () => {
    const e = descarte({ causa: 'pagada_antes_del_corte', motivo: ' ' });
    expect(Object.keys(erroresDeDescartar(e, '2026-11-29')).sort()).toEqual(['motivo', 'naturaleza', 'proveedorId']);
  });

  it('cada causa manda solo lo suyo', () => {
    expect(pedidoDeDescartar(descarte({ causa: 'no_se_debe', fecha: '2026-03-03' }))).toEqual({
      causa: 'no_se_debe',
      motivo: 'Se pagó',
    });
    expect(pedidoDeDescartar(descarte({ causa: 'ya_pagada', movimientoDePagoId: 'p1', moduloDelPago: 'x' }))).toEqual({
      causa: 'ya_pagada',
      motivo: 'Se pagó',
      medio: 'cuenta_bancaria',
      movimientoDePagoId: 'p1',
    });
  });
});

describe('listas y avisos', () => {
  it('los proveedores van por nombre y los inactivos al final', () => {
    const opciones = opcionesDeProveedoresElegibles([
      { id: '1', nombre: 'Zeta', activo: true },
      { id: '2', nombre: 'Alfa', activo: false },
      { id: '3', nombre: 'Beta', activo: true },
    ]);
    expect(opciones.map((o) => o.texto)).toEqual(['Beta', 'Zeta', 'Alfa (inactivo)']);
  });

  it('marca los pagos del mismo beneficiario y conserva el orden del servidor', () => {
    const [primero, segundo] = opcionesDePagosSustitutos([
      pago(),
      pago({ movimientoId: 'p2', delMismoBeneficiario: false }),
    ]);
    expect(primero?.texto).toMatch(/^Mismo beneficiario/);
    expect(segundo?.texto).not.toMatch(/Mismo/);
  });

  it('avisa del monto distinto solo si hay un pago elegido', () => {
    expect(montoDistinto(undefined, cheque)).toBe(false);
    expect(montoDistinto(pago(), cheque)).toBe(false);
    expect(montoDistinto(pago({ monto: '1400.00' }), cheque)).toBe(true);
  });

  it('nombra el cheque con o sin número', () => {
    expect(nombreDelCheque(cheque)).toBe('Cheque 1024');
    expect(nombreDelCheque({ ...cheque, numeroDeCheque: null })).toBe('Cheque sin número');
  });
});

describe('textos legales', () => {
  it('la prescripción da los plazos del Código Civil y no da por entregado el cheque', () => {
    const { texto, pendienteDeCotejo } = textoDePrescripcion('10/01/2026');
    expect(texto).toMatch(/no borra la deuda por sí sola/);
    expect(texto).toMatch(/5 años/);
    expect(texto).toMatch(/2 años/);
    expect(texto).toMatch(/Código de Trabajo/);
    expect(texto).toMatch(/cheque fechado el 10\/01\/2026/);
    expect(pendienteDeCotejo).toBe(false);
  });

  it('«No se debe» cita el art. 17 y no el 7.4, y separa anulación de nota de crédito', () => {
    expect(TEXTO_DE_NO_SE_DEBE.texto).toMatch(/art\. 17/);
    expect(TEXTO_DE_NO_SE_DEBE.texto).not.toMatch(/7\.4/);
    expect(TEXTO_DE_NO_SE_DEBE.texto).toMatch(/anuló la factura/);
    expect(TEXTO_DE_NO_SE_DEBE.texto).toMatch(/no tomó crédito fiscal/);
    expect(TEXTO_DE_NO_SE_DEBE.pendienteDeCotejo).toBe(false);
  });

  it('ya no quedan textos sin cotejar', () => {
    expect(textosPendientesDeCotejo()).toEqual([]);
  });
});

describe('ayuda del documento del pago', () => {
  it('dice de dónde se copia el código, por módulo, y no promete una ficha', () => {
    expect(ayudaDelDocumentoDelPago('caja-chica')).toContain('no hay ficha de gasto');
    expect(ayudaDelDocumentoDelPago('inventarios')).toContain('Inventarios');
    expect(ayudaDelDocumentoDelPago('')).toContain('dirección de la página');
    for (const m of ['caja-chica', 'activos-fijos', ''])
      expect(ayudaDelDocumentoDelPago(m)).not.toContain('ficha del documento');
  });
});
