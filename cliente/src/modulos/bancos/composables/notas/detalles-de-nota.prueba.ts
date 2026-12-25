import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Movimiento } from '../../servicios/movimientos.api';
import { CLASE_DE_TIPO, SIGNO_DE_TIPO, detallesDeNota, tituloDeNota } from './detalles-de-nota';

// `detallesDeNota` da formato con `formatearFecha`, que lee la sesión (Pinia).
beforeEach(() => setActivePinia(createPinia()));

const base: Movimiento = {
  id: 'registro-1',
  cuentaBancariaId: 'cuenta-1',
  tipo: 'credito',
  fecha: '2026-09-27',
  monto: '1250.50',
  moneda: 'GTQ',
  tipoDeCambio: '1',
  montoEnQuetzales: '1250.50',
  fechaDelTipoDeCambio: null,
  saldoInicial: false,
  referencia: 'Boleta 123',
  beneficiario: 'Un cliente',
  observaciones: null,
  cuentaBancariaNombre: 'Cuenta monetaria',
  anuladoEn: null,
  motivoDeAnulacion: null,
  transferenciaId: null,
  chequeId: null,
  numeroDeCheque: null,
  numero: null,
  anioDeNumero: 0,
  moduloDeOrigen: null,
  documentoDeOrigenId: null,
  conciliacionId: null,
  revertidoEn: null,
  motivoDeReversion: null,
  revierteAId: null,
  parteDeApertura: null,
  puedeAnular: true,
  puedeEliminar: true,
  conceptoId: 'concepto-1',
  conceptoNombre: 'Concepto de prueba',
  interesBruto: null,
  isrRetenido: null,
  puedeReclasificar: true,
  puedeAsignarTercero: false,
  terceroId: null,
  terceroNombre: null,
  marcadaParaModulo: null,
  desglose: [],
  puedeMarcar: false,
  puedeDesmarcar: false,
  puedeCorregir: true,
  ligas: [],
};

describe('título de la nota', () => {
  it('es "Nota de crédito" o "Nota de débito" según el tipo', () => {
    expect(tituloDeNota({ tipo: 'credito' })).toBe('Nota de crédito');
    expect(tituloDeNota({ tipo: 'debito' })).toBe('Nota de débito');
  });
});

describe('color y signo del monto', () => {
  it('el crédito entra en verde con "+"', () => {
    expect(SIGNO_DE_TIPO.credito).toBe('+');
    expect(CLASE_DE_TIPO.credito).toContain('campo');
  });

  it('el débito sale en rojo con "−"', () => {
    expect(SIGNO_DE_TIPO.debito).toBe('−');
    expect(CLASE_DE_TIPO.debito).toContain('red');
  });
});

describe('detalles de la nota', () => {
  it('lleva cuenta, fecha, concepto, referencia y beneficiario', () => {
    const detalles = detallesDeNota(base);
    expect(detalles.map((d) => d.etiqueta)).toEqual([
      'Cuenta',
      'Fecha',
      'Concepto',
      'Referencia',
      'Beneficiario u origen',
    ]);
  });

  it('muestra el número primero, con el año si la empresa reinicia por año', () => {
    expect(detallesDeNota({ ...base, numero: 15, anioDeNumero: 0 })[0]).toEqual({ etiqueta: 'No.', valor: '15' });
    expect(detallesDeNota({ ...base, numero: 15, anioDeNumero: 2026 })[0]).toEqual({
      etiqueta: 'No.',
      valor: '2026-15',
    });
  });

  it('agrega las observaciones solo si hay', () => {
    const detalles = detallesDeNota({ ...base, observaciones: 'Una nota.' });
    expect(detalles.map((d) => d.etiqueta)).toContain('Observaciones');
  });

  it('agrega el motivo de anulación cuando está anulada', () => {
    const detalles = detallesDeNota({
      ...base,
      anuladoEn: '2026-09-27T10:00:00.000Z',
      motivoDeAnulacion: 'Registrada por error',
    });
    expect(detalles).toContainEqual({ etiqueta: 'Motivo de anulación', valor: 'Registrada por error' });
  });

  it('agrega el motivo de la anulación cuando ya se revirtió con su inverso', () => {
    const detalles = detallesDeNota({
      ...base,
      revertidoEn: '2026-09-28T10:00:00.000Z',
      motivoDeReversion: 'Boleta duplicada',
    });
    expect(detalles).toContainEqual({ etiqueta: 'Motivo de anulación', valor: 'Boleta duplicada' });
  });

  it('muestra el origen solo si lo generó otro módulo', () => {
    const conOrigen = detallesDeNota({ ...base, moduloDeOrigen: 'cuentas-por-pagar', documentoDeOrigenId: 'doc-1' });
    expect(conOrigen).toContainEqual({ etiqueta: 'Origen', valor: 'Cuentas por pagar' });
    expect(detallesDeNota(base).map((d) => d.etiqueta)).not.toContain('Origen');
  });
});

describe('detalles de una nota ligada', () => {
  const liga = {
    modulo: 'cuentas-por-pagar',
    clase: 'pagos' as const,
    situacion: 'vigente' as const,
    documentos: [{ id: 'p-4', numero: '4' }],
  };
  const avisos = (nota: Parameters<typeof detallesDeNota>[0], activo = true) =>
    detallesDeNota(nota, { moduloActivo: () => activo, puede: () => true }).filter((d) => d.etiqueta === 'Aviso');

  it('pone la explicación completa, a todo lo ancho para que no se recorte a 390 px', () => {
    expect(avisos({ ...base, marcadaParaModulo: 'cuentas-por-pagar', ligas: [liga] })).toEqual([
      {
        etiqueta: 'Aviso',
        valor: 'Aplicada al pago 4 de Cuentas por pagar. Para cambiarla, anule primero ese pago.',
        largo: true,
      },
    ]);
  });

  it('con el módulo apagado no repite el aviso general', () => {
    const textos = avisos({ ...base, marcadaParaModulo: 'cuentas-por-pagar', ligas: [liga] }, false);
    expect(textos).toHaveLength(1);
    expect(textos[0]?.valor).toContain('que hoy no está activo');
  });

  it('de una nota ya anulada no dice que se puede anular', () => {
    const anulada = { ...liga, situacion: 'anulada' as const, documentos: [] };
    expect(avisos({ ...base, ligas: [anulada] })).toHaveLength(1);
    expect(avisos({ ...base, ligas: [anulada], anuladoEn: '2026-02-01T00:00:00Z' })).toEqual([]);
  });

  it.each([
    ['cuentas-por-pagar', 'pagos', 'Tuvo pagos en Cuentas por pagar'],
    ['cuentas-por-cobrar', 'cobros', 'Tuvo cobros en Ventas y cobros'],
  ] as const)('solo con lo anulado de %s da un solo aviso, marcada o no', (modulo, clase, frase) => {
    const anulada = { modulo, clase, situacion: 'anulada' as const, documentos: [] };
    const suelta = { ...base, ligas: [anulada] };
    const marcada = { ...suelta, marcadaParaModulo: modulo, puedeAnular: false, puedeCorregir: false };

    expect(avisos(marcada, false).map(({ valor }) => valor)).toEqual([
      `${frase}, hoy anulados. Sigue marcada para ese módulo, que hoy no está activo. Para cambiarla, pida a soporte que lo active.`,
    ]);
    expect(avisos(suelta, false).map(({ valor }) => valor)).toEqual([
      `${frase}, hoy anulados: se puede anular, pero no eliminar.`,
    ]);
    for (const baja of [{ anuladoEn: '2026-02-01T00:00:00Z' }, { revertidoEn: '2026-02-01T00:00:00Z' }]) {
      expect(avisos({ ...marcada, ...baja }, false)).toEqual([]);
    }
    expect(avisos({ ...marcada, revierteAId: 'otra' }, false)).toEqual([]);
  });

  it('el aviso general pide el módulo a soporte y no sale en una nota anulada o revertida', () => {
    const marcada = { ...base, marcadaParaModulo: 'cuentas-por-pagar' };
    expect(avisos(marcada, false).map(({ valor }) => valor)).toEqual([
      'Para cambiar este movimiento, pida a soporte que active Cuentas por pagar: lo generó o lo marcó ese módulo.',
    ]);
    expect(avisos({ ...marcada, anuladoEn: '2026-02-01T00:00:00Z' }, false)).toEqual([]);
    expect(avisos({ ...marcada, revertidoEn: '2026-02-01T00:00:00Z' }, false)).toEqual([]);
  });

  it.each([true, false])(
    'de lo que se anula desde Planilla (módulo activo: %s) no repite «solo se anula»',
    (activo) => {
      const origen = { modulo: 'planilla', clase: 'origen' as const, situacion: 'vigente' as const, documentos: [] };
      const detalles = detallesDeNota(
        { ...base, moduloDeOrigen: 'planilla', ligas: [origen] },
        { moduloActivo: () => activo, puede: () => true },
      );
      expect(detalles.map(({ etiqueta }) => etiqueta)).not.toContain('Nota');
      expect(detalles.filter(({ etiqueta }) => etiqueta === 'Aviso')).toHaveLength(1);
    },
  );

  it('lo generado por un módulo apagado, sin liga, pide el módulo a soporte', () => {
    const textos = avisos({ ...base, moduloDeOrigen: 'cuentas-por-liquidar' }, false);
    expect(textos).toHaveLength(1);
    expect(textos[0]?.valor).toContain('pida a soporte que active Cuentas por liquidar');
  });
});
