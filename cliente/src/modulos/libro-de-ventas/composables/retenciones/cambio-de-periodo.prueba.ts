import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { RetencionRecibida } from '../../servicios/retenciones.api';
import { VENTANA_DE_INFORME, VENTANA_DE_PERIODO } from '../../textos-de-retenciones';
import { OPCIONES_DEL_MES, TEXTOS_DEL_MES } from '../../textos-del-mes-de-la-retencion';
import { edicionDeAccionAbierta, erroresDeAccion, resumenDeAccion } from './acciones-de-retencion';
import { constanciaPorLeer, notasDelCambioDePeriodo } from './cambio-de-periodo';
import { accionesDeLaRetencion } from './datos-de-retenciones';
import { retencionRecibida } from './retenciones.soporte';
import { usarFechaDeConstancia } from './usar-fecha-de-constancia';

beforeEach(() => setActivePinia(createPinia()));

const conPapel = (cambios: Partial<RetencionRecibida> = {}): RetencionRecibida =>
  retencionRecibida({
    fechaDelDocumento: '2026-11-28',
    constanciaId: 'k1',
    periodoDeAplicacion: '2027-02-01',
    estadoVisible: 'con_constancia',
    ...cambios,
  });
const CONSTANCIA = '2026-12-18';
const notas = (retencion: RetencionRecibida, periodo: string, fecha: string | null = CONSTANCIA) =>
  notasDelCambioDePeriodo(retencion, periodo, fecha);
const corto = { factura: 'noviembre', constancia: 'diciembre' };

describe('las notas antes de cambiar el período', () => {
  it('cliente privado: el mes de la factura, el de la constancia y un tercero', () => {
    expect(notas(conPapel(), '2026-11')).toEqual([
      OPCIONES_DEL_MES.privados.factura(corto),
      TEXTOS_DEL_MES.declaracionSugerida,
    ]);
    expect(notas(conPapel(), '2026-12')).toEqual([OPCIONES_DEL_MES.privados.constancia(corto)]);
    expect(notas(conPapel(), '2027-01')).toEqual([
      TEXTOS_DEL_MES.otroMes('enero de 2027'),
      TEXTOS_DEL_MES.declaracionSugerida,
    ]);
  });

  it('el Estado usa sus textos; el 5 % y el saldo inicial, los de «otra»', () => {
    const estado = conPapel({ regla: 'iva_sector_publico' });
    expect(notas(estado, '2026-11')[0]).toBe(OPCIONES_DEL_MES.estado.factura(corto));
    expect(notas(estado, '2026-12')).toEqual([OPCIONES_DEL_MES.estado.constancia(corto)]);
    const cinco = conPapel({ regla: 'iva_pequeno_contribuyente' });
    expect(notas(cinco, '2026-12')).toEqual([OPCIONES_DEL_MES.otra.constancia(corto)]);
    const saldo = conPapel({ documentoId: null, origen: 'saldo_inicial' });
    expect(notas(saldo, '2026-12')).toEqual([
      OPCIONES_DEL_MES.otra.constancia(corto),
      TEXTOS_DEL_MES.saldoInicial('11/2026'),
    ]);
    expect(notas(saldo, '2026-11')).not.toContain(TEXTOS_DEL_MES.saldoInicial('11/2026'));
  });

  it('una constancia con fecha anterior a la factura cuenta como el mes de la factura', () => {
    expect(notas(conPapel(), '2026-11', '2026-10-30')).toEqual([]);
  });

  it('el ISR solo avisa que no es el mes de la factura y no pide la constancia', () => {
    const isr = conPapel({ regla: 'isr_opcional_simplificado', impuesto: 'isr' });
    expect(notas(isr, '2027-01', null)).toEqual([
      'Enero de 2027 no es el mes de la factura, que es donde se descuenta el ISR retenido. Confírmelo con su contador.',
    ]);
    expect(notas(isr, '2026-11', null)).toEqual([]);
    expect(constanciaPorLeer(isr, 'periodo')).toBeNull();
    expect(constanciaPorLeer(conPapel(), 'periodo')).toBe('k1');
    expect(constanciaPorLeer(conPapel(), 'ajustar')).toBeNull();
  });

  it('no hay nota mientras no se escoja un mes distinto del actual', () => {
    expect(notas(conPapel(), '2027-02')).toEqual([]);
    expect(notas(conPapel(), '')).toEqual([]);
  });
});

describe('el resumen de la ventana', () => {
  const resumen = (retencion: RetencionRecibida, fecha: string | null) =>
    resumenDeAccion(edicionDeAccionAbierta(retencion, 'periodo'), fecha);

  it('con IVA muestra la factura, la constancia y el mes en que se resta', () => {
    const texto = resumen(conPapel({ periodoDeAplicacion: '2026-11-01' }), CONSTANCIA);
    expect(texto).toContain('Factura: 28/11/2026. Constancia: 18/12/2026. Se resta en: noviembre de 2026.');
    expect(resumen(conPapel(), null)).toContain('Factura: 28/11/2026. Se resta en: febrero de 2027.');
  });

  it('con ISR muestra la factura y el mes en que cuenta', () => {
    const isr = conPapel({ regla: 'isr_opcional_simplificado', impuesto: 'isr', constanciaId: null });
    expect(resumen(isr, null)).toContain('Factura: 28/11/2026. Cuenta en: febrero de 2027.');
  });
});

describe('a quién se le ofrece', () => {
  it('el IVA sin constancia no; el ISR sin constancia sí', () => {
    expect(accionesDeLaRetencion(retencionRecibida()).periodo).toBe(false);
    const isr = retencionRecibida({ regla: 'isr_opcional_simplificado', impuesto: 'isr' });
    expect(accionesDeLaRetencion(isr).periodo).toBe(true);
  });
});

describe('la fecha de la constancia', () => {
  it('si no se puede leer lo dice y se puede guardar', async () => {
    const lectura = usarFechaDeConstancia(() => Promise.reject(new Error('sin red')));
    await lectura.leer('k1');

    expect([lectura.fecha.value, lectura.fallo.value]).toEqual([null, true]);
    const edicion = { ...edicionDeAccionAbierta(conPapel(), 'periodo'), periodo: '2026-11', motivo: 'Lo pidió' };
    expect(erroresDeAccion(edicion)).toEqual({});
  });

  it('descarta la respuesta tardía de otra retención', async () => {
    const pendientes = new Map<string, (respuesta: { fecha: string }) => void>();
    const lectura = usarFechaDeConstancia((id) => new Promise((resolver) => pendientes.set(id, resolver)));
    const primera = lectura.leer('k1');
    const segunda = lectura.leer('k2');
    pendientes.get('k2')?.({ fecha: '2026-12-18' });
    pendientes.get('k1')?.({ fecha: '2026-01-01' });
    await Promise.all([primera, segunda]);

    expect(lectura.fecha.value).toBe('2026-12-18');
  });
});

describe('las ayudas', () => {
  it('la del período dice qué pasa con un mes declarado y la del informe, que la tarjeta no se anota', () => {
    expect(VENTANA_DE_PERIODO.ayuda).toContain('si su empresa bloquea los meses declarados, primero hay que reabrirlo');
    expect(VENTANA_DE_INFORME.ayudaDeTarjeta).toContain('todavía no se anota aquí');
  });
});
