import { beforeEach, describe, expect, it } from 'vitest';
import {
  MotivoDelAjusteObligatorio,
  PeriodoDeAplicacionInvalido,
} from '../../../dominio/retenciones/errores-de-retenciones.js';
import type { MesDeAplicacion } from '../../../dominio/retenciones/mes-de-aplicacion.js';
import { facturaConRetencion, LINEA_GRANDE, unicaRetencionDe } from '../../../pruebas/ayudas-de-retenciones.soporte.js';
import {
  armarEscenarioDeVentas,
  CLIENTE,
  solicitudDeVenta,
  type EscenarioDeVentas,
} from '../../../pruebas/escenario-de-ventas.soporte.js';
import type { SolicitudDeConstancia } from '../../dto/solicitud-de-retenciones.js';

let e: EscenarioDeVentas;

beforeEach(() => {
  e = armarEscenarioDeVentas();
});

/** La factura es de marzo y la constancia, de abril. */
const constancia = (retencionIds: string[], cambios: Partial<SolicitudDeConstancia> = {}): SolicitudDeConstancia => ({
  clienteId: CLIENTE,
  impuesto: 'iva',
  numero: 'C-1',
  fecha: '2026-04-10',
  total: '180.00',
  retencionIds,
  ...cambios,
});

async function conLaOpcion(privados: MesDeAplicacion, fechaEmision = '2026-03-15') {
  e.mesDeAplicacion.reglas = { privados, sectorPublico: 'constancia' };
  const factura = await facturaConRetencion(e, { fechaEmision });
  return unicaRetencionDe(e, factura.id).id;
}

const registrar = (id: string, cambios: Partial<SolicitudDeConstancia> = {}) =>
  e.registrarConstancia.ejecutar(e.operador, constancia([id], cambios));
const periodoDe = (id: string) => e.retenciones.guardadas.get(id)!.periodoDeAplicacion;

describe.each([
  { opcion: 'factura', delRegla: '2026-03-01', elOtro: '2026-04-01', eleccionDelOtro: 'constancia' },
  { opcion: 'constancia', delRegla: '2026-04-01', elOtro: '2026-03-01', eleccionDelOtro: 'factura' },
] as const)('con la opción «$opcion»', ({ opcion, delRegla, elOtro, eleccionDelOtro }) => {
  it('propone su mes sin preguntar ni auditar', async () => {
    const id = await conLaOpcion(opcion);

    await registrar(id);

    expect(periodoDe(id)).toBe(delRegla);
    expect(e.auditoria.acciones()).toEqual([]);
  });

  it('elegir el otro pide motivo y deja `corregir` con el mes propuesto', async () => {
    const id = await conLaOpcion(opcion);

    await expect(registrar(id, { mesElegido: eleccionDelOtro })).rejects.toThrow(MotivoDelAjusteObligatorio);
    await registrar(id, { mesElegido: eleccionDelOtro, motivoDelPeriodo: 'El contador' });

    expect(periodoDe(id)).toBe(elOtro);
    expect(e.auditoria.entradas).toMatchObject([
      { accion: 'corregir', motivo: 'El contador', anterior: { periodoDeAplicacion: delRegla } },
    ]);
  });

  it('elegir a mano el mismo mes de la regla no pide motivo', async () => {
    const id = await conLaOpcion(opcion);

    await registrar(id, { mesElegido: opcion });

    expect(periodoDe(id)).toBe(delRegla);
    expect(e.auditoria.acciones()).toEqual([]);
  });

  it('3 y 14: con su mes declarado se pregunta; rectificar avisa (apagado) o exige reabrir (encendido)', async () => {
    const id = await conLaOpcion(opcion);
    e.control.declarados.add(delRegla);

    await expect(registrar(id)).rejects.toMatchObject({
      codigo: 'periodo_de_aplicacion_declarado',
      detalles: { razon: 'elegir', declarados: [{ periodo: delRegla, bloquea: false }] },
    });
    e.control.bloquea = true;
    await expect(registrar(id, { mesElegido: opcion })).rejects.toMatchObject({ detalles: { razon: 'reabrir' } });
    e.control.bloquea = false;
    const { avisos } = await registrar(id, { mesElegido: opcion });

    expect(periodoDe(id)).toBe(delRegla);
    expect(avisos.join(' ')).toContain('presente la rectificación');
  });

  it('15: con los dos meses declarados se pregunta cuál rectificar', async () => {
    const id = await conLaOpcion(opcion);
    e.control.declarados.add('2026-03-01').add('2026-04-01');

    await expect(registrar(id)).rejects.toMatchObject({
      detalles: {
        razon: 'elegir',
        retenciones: [{ mesDeLaFactura: '2026-03-01', mesDeLaConstancia: '2026-04-01', mesDeLaRegla: delRegla }],
        declarados: [
          { periodo: '2026-03-01', bloquea: false },
          { periodo: '2026-04-01', bloquea: false },
        ],
      },
    });
  });
});

describe('avisos y límites al registrar', () => {
  it('avisa de la declaración sugerida, del mes ajeno y rechaza antes de la factura', async () => {
    const id = await conLaOpcion('factura');

    await expect(registrar(id, { periodoDeAplicacion: '2026-02-01', motivoDelPeriodo: 'x' })).rejects.toThrow(
      PeriodoDeAplicacionInvalido,
    );
    const { avisos } = await registrar(id, { periodoDeAplicacion: '2026-05-01', motivoDelPeriodo: 'x' });

    expect(avisos).toEqual([
      expect.stringContaining('la SAT'),
      'Mayo no es el mes de la factura ni el de la constancia. Confírmelo con su contador.',
    ]);
  });

  it('el mes anterior a la fecha de inicio no se pregunta aunque figure declarado', async () => {
    const id = await conLaOpcion('factura');
    e.empresa.datos.fechaDeInicio = '2026-04-01';
    e.control.declarados.add('2026-03-01');
    e.control.bloquea = true;

    await registrar(id);

    expect(periodoDe(id)).toBe('2026-03-01');
  });

  it('10: al anular y anotar otra, el mes se calcula de nuevo desde la factura', async () => {
    const id = await conLaOpcion('constancia');
    const { resultado } = await registrar(id);
    await e.anularConstancia.ejecutar(e.operador, { constanciaId: resultado.id, motivo: 'x' });
    e.mesDeAplicacion.reglas.privados = 'factura';

    await registrar(id, { numero: 'C-2' });

    expect(periodoDe(id)).toBe('2026-03-01');
  });

  it('el ISR no admite escoger el mes', async () => {
    e.historial.regimen = { regimenIva: 'general', regimenIsr: 'opcional_simplificado', esAgenteDeRetencionIva: false };
    const factura = await facturaConRetencion(e);
    const { resultado } = await e.informar.ejecutar(e.operador, {
      documentoId: factura.id,
      regla: 'isr_opcional_simplificado',
      base: '10000.00',
      monto: '500.00',
    });

    await expect(
      registrar(resultado.id, { impuesto: 'isr', total: '500.00', mesElegido: 'constancia' }),
    ).rejects.toThrow(PeriodoDeAplicacionInvalido);
  });
});

describe('cambiar el período', () => {
  it('no va antes del mes de la factura ni existe en la factura especial', async () => {
    const id = await conLaOpcion('constancia');
    await e.registrar.ejecutar(
      e.operador,
      solicitudDeVenta({ tipo: 'factura_especial_recibida', serie: 'ESP', numero: '5', lineas: [LINEA_GRANDE] }),
    );
    const especial = e.retenciones.todas().find((r) => r.origen === 'factura_especial')!;
    const cambiar = (retencionId: string, periodo: string) =>
      e.cambiarPeriodo.ejecutar(e.operador, { retencionId, periodo, motivo: 'x' });

    await expect(cambiar(id, '2026-02-10')).rejects.toThrow(PeriodoDeAplicacionInvalido);
    await expect(cambiar(especial.id, '2026-05-10')).rejects.toThrow(PeriodoDeAplicacionInvalido);
  });

  it('avisa como al registrar cuando queda fuera del mes de la constancia', async () => {
    const id = await conLaOpcion('constancia');
    await registrar(id);

    const { avisos } = await e.cambiarPeriodo.ejecutar(e.operador, {
      retencionId: id,
      periodo: '2026-05-01',
      motivo: 'x',
    });

    expect(avisos.join(' ')).toContain('Mayo no es el mes de la factura');
  });
});
