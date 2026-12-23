import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  ConstanciaAnulada,
  ConstanciaDeFacturaEspecial,
  ConstanciaNoCuadra,
  ConstanciaRepetida,
  MotivoDelAjusteObligatorio,
  PeriodoDeAplicacionDeclarado,
  RetencionesDeLaConstanciaInvalidas,
} from '../../../dominio/retenciones/errores-de-retenciones.js';
import { facturaConRetencion, LINEA_GRANDE, unicaRetencionDe } from '../../../pruebas/ayudas-de-retenciones.soporte.js';
import {
  armarEscenarioDeVentas,
  CLIENTE,
  solicitudDeVenta,
  type EscenarioDeVentas,
} from '../../../pruebas/escenario-de-ventas.soporte.js';
import { PeriodoDeclarado } from '../../errores.js';
import type { SolicitudDeConstancia } from '../../dto/solicitud-de-retenciones.js';

let e: EscenarioDeVentas;

beforeEach(() => {
  e = armarEscenarioDeVentas();
});

/** Una constancia por Q180.00 de IVA con la retención de la factura; `cambios` la ajusta. */
const constancia = (retencionIds: string[], cambios: Partial<SolicitudDeConstancia> = {}): SolicitudDeConstancia => ({
  clienteId: CLIENTE,
  impuesto: 'iva',
  numero: 'C-1',
  fecha: '2026-04-10',
  total: '180.00',
  retencionIds,
  ...cambios,
});

async function facturaYSuRetencion(numero?: string) {
  const factura = await facturaConRetencion(e, numero ? { numero } : {});
  return { factura, retencion: unicaRetencionDe(e, factura.id) };
}

describe('registrar una constancia', () => {
  it('liga las retenciones y les pone el mes de la constancia como período de aplicación', async () => {
    const { retencion } = await facturaYSuRetencion();

    const { resultado, avisos } = await e.registrarConstancia.ejecutar(e.operador, constancia([retencion.id]));

    expect(resultado).toMatchObject({ numero: 'C-1', total: '180.00', tieneArchivo: false, esElDocumento: false });
    expect(resultado.retenciones.map((r) => [r.id, r.periodoDeAplicacion, r.estadoVisible])).toEqual([
      [retencion.id, '2026-04-01', 'con_constancia'],
    ]);
    expect(e.retenciones.guardadas.get(retencion.id)).toMatchObject({
      constanciaId: resultado.id,
      periodoDeAplicacion: '2026-04-01',
    });
    expect(avisos).toEqual([]);
  });

  it('el ISR del opcional simplificado conserva el mes de la factura', async () => {
    e.historial.regimen = { regimenIva: 'general', regimenIsr: 'opcional_simplificado', esAgenteDeRetencionIva: false };
    const factura = await facturaConRetencion(e, { numero: 'ISR' });
    const { resultado } = await e.informar.ejecutar(e.operador, {
      documentoId: factura.id,
      regla: 'isr_opcional_simplificado',
      base: '10000.00',
      monto: '500.00',
    });

    await e.registrarConstancia.ejecutar(e.operador, constancia([resultado.id], { impuesto: 'isr', total: '500.00' }));

    expect(e.retenciones.guardadas.get(resultado.id)?.periodoDeAplicacion).toBe('2026-03-01');
  });

  it('el ISR de un mes ya declarado se ampara aunque el control esté encendido: no cambia de período', async () => {
    e.historial.regimen = { regimenIva: 'general', regimenIsr: 'opcional_simplificado', esAgenteDeRetencionIva: false };
    const factura = await facturaConRetencion(e, { numero: 'ISR' });
    const { resultado } = await e.informar.ejecutar(e.operador, {
      documentoId: factura.id,
      regla: 'isr_opcional_simplificado',
      base: '10000.00',
      monto: '500.00',
    });
    e.control.declarados.add('2026-03-01');
    e.control.bloquea = true;

    await e.registrarConstancia.ejecutar(
      e.operador,
      constancia([resultado.id], { impuesto: 'isr', total: '500.00', fecha: '2026-04-05' }),
    );

    expect(e.retenciones.guardadas.get(resultado.id)?.periodoDeAplicacion).toBe('2026-03-01');
  });

  it('si no cuadra con el total, dice la diferencia; si ya hay otra igual vigente o la retención es ajena, rechaza', async () => {
    const { retencion } = await facturaYSuRetencion();
    const otra = await facturaYSuRetencion('2');

    await expect(
      e.registrarConstancia.ejecutar(e.operador, constancia([retencion.id], { total: '200.00' })),
    ).rejects.toThrow(ConstanciaNoCuadra);
    await e.registrarConstancia.ejecutar(e.operador, constancia([retencion.id]));
    await expect(e.registrarConstancia.ejecutar(e.operador, constancia([otra.retencion.id]))).rejects.toThrow(
      ConstanciaRepetida,
    );
    await expect(
      e.registrarConstancia.ejecutar(e.operador, constancia([retencion.id], { numero: 'C-2' })),
    ).rejects.toThrow(RetencionesDeLaConstanciaInvalidas);
    await expect(
      e.registrarConstancia.ejecutar(e.operador, constancia([crypto.randomUUID()], { numero: 'C-3' })),
    ).rejects.toThrow(RecursoNoEncontrado);
  });

  it('con el mes que toca declarado se pregunta, con el control apagado o encendido; encendido, además se reabre', async () => {
    const { retencion } = await facturaYSuRetencion();
    e.control.declarados.add('2026-04-01');
    e.control.bloquea = true;

    await expect(e.registrarConstancia.ejecutar(e.operador, constancia([retencion.id]))).rejects.toThrow(
      PeriodoDeAplicacionDeclarado,
    );
    await expect(
      e.registrarConstancia.ejecutar(e.operador, constancia([retencion.id], { mesElegido: 'constancia' })),
    ).rejects.toMatchObject({ detalles: { razon: 'reabrir' } });
    e.control.bloquea = false;
    await expect(e.registrarConstancia.ejecutar(e.operador, constancia([retencion.id]))).rejects.toMatchObject({
      detalles: { razon: 'elegir' },
    });
    const { avisos } = await e.registrarConstancia.ejecutar(
      e.operador,
      constancia([retencion.id], { mesElegido: 'constancia' }),
    );

    expect(avisos).toEqual([expect.stringContaining('ya está declarado'), expect.stringContaining('siguen')]);
  });

  it('el usuario puede escoger otro período sin declarar, con motivo, y queda la auditoría `corregir`', async () => {
    const { retencion } = await facturaYSuRetencion();
    e.control.declarados.add('2026-04-01');
    e.control.bloquea = true;
    const escogido = constancia([retencion.id], {
      periodoDeAplicacion: '2026-05-15',
      motivoDelPeriodo: 'Lo pidió el contador',
    });

    await expect(e.registrarConstancia.ejecutar(e.operador, { ...escogido, motivoDelPeriodo: null })).rejects.toThrow(
      MotivoDelAjusteObligatorio,
    );
    await e.registrarConstancia.ejecutar(e.operador, escogido);

    expect(e.retenciones.guardadas.get(retencion.id)?.periodoDeAplicacion).toBe('2026-05-01');
    expect(e.auditoria.acciones()).toEqual(['libro-de-ventas.retenciones:corregir']);
    e.control.declarados.add('2026-06-01');
    const { retencion: otra } = await facturaYSuRetencion('2');
    await expect(
      e.registrarConstancia.ejecutar(
        e.operador,
        constancia([otra.id], { numero: 'C-9', periodoDeAplicacion: '2026-06-02', motivoDelPeriodo: 'x' }),
      ),
    ).rejects.toMatchObject({ codigo: 'periodo_de_aplicacion_declarado', detalles: { razon: 'reabrir' } });
  });
});

describe('anular una constancia', () => {
  it('suelta sus retenciones (con su período), deja la auditoría `anular` y permite repetir el número', async () => {
    const { retencion } = await facturaYSuRetencion();
    const { resultado } = await e.registrarConstancia.ejecutar(e.operador, constancia([retencion.id]));

    const anulada = await e.anularConstancia.ejecutar(e.operador, { constanciaId: resultado.id, motivo: 'Error' });

    expect(anulada.resultado).toMatchObject({ estado: 'anulada' });
    expect(e.retenciones.guardadas.get(retencion.id)).toMatchObject({
      constanciaId: null,
      periodoDeAplicacion: '2026-04-01',
    });
    expect(e.auditoria.acciones()).toEqual(['libro-de-ventas.constancias:anular']);
    await expect(
      e.anularConstancia.ejecutar(e.operador, { constanciaId: resultado.id, motivo: 'Otra vez' }),
    ).rejects.toThrow(ConstanciaAnulada);
    await expect(e.registrarConstancia.ejecutar(e.operador, constancia([retencion.id]))).resolves.toBeDefined();
  });

  it('con el mes declarado y el control encendido no se anula, y la de una factura especial no se anula sola', async () => {
    const { retencion } = await facturaYSuRetencion();
    const { resultado } = await e.registrarConstancia.ejecutar(e.operador, constancia([retencion.id]));
    e.control.declarados.add('2026-04-01');
    e.control.bloquea = true;
    const especial = await e.registrar.ejecutar(
      e.operador,
      solicitudDeVenta({ tipo: 'factura_especial_recibida', serie: 'ESP', numero: '5', lineas: [LINEA_GRANDE] }),
    );
    const propia = [...e.constancias.guardadas.values()].find((c) => c.esElDocumento)!;

    await expect(e.anularConstancia.ejecutar(e.operador, { constanciaId: resultado.id, motivo: 'x' })).rejects.toThrow(
      PeriodoDeclarado,
    );
    await expect(e.anularConstancia.ejecutar(e.operador, { constanciaId: propia.id, motivo: 'x' })).rejects.toThrow(
      ConstanciaDeFacturaEspecial,
    );
    expect(especial.documento.estado).toBe('vigente');
  });
});

describe('archivo de la constancia', () => {
  const contenido = Buffer.from('%PDF-1.7 de prueba');

  it('se sube, se abre con un nombre del servidor y al reemplazarlo el anterior se borra (auditoría `adjuntar`)', async () => {
    const { retencion } = await facturaYSuRetencion();
    const { resultado } = await e.registrarConstancia.ejecutar(e.operador, constancia([retencion.id]));

    const subida = await e.subirArchivo.ejecutar(e.operador, {
      constanciaId: resultado.id,
      contenido,
      nombre: '../../x.pdf',
    });
    const primero = [...e.documentos.guardados.keys()][0]!;
    await e.subirArchivo.ejecutar(e.operador, { constanciaId: resultado.id, contenido, nombre: null });
    const abierto = await e.abrirArchivo.ejecutar(e.operador, resultado.id);

    expect(subida.tieneArchivo).toBe(true);
    expect(e.documentos.guardados.has(primero)).toBe(false);
    expect(e.documentos.guardados.size).toBe(1);
    expect(abierto).toMatchObject({ nombre: 'constancia.pdf', tipoMime: 'application/pdf' });
    expect(e.auditoria.acciones()).toEqual([
      'libro-de-ventas.constancias:adjuntar',
      'libro-de-ventas.constancias:adjuntar',
    ]);
  });

  it('no se sube a una anulada ni a la de una factura especial, ni se abre uno que no existe; el archivo inválido no guarda nada', async () => {
    const { retencion } = await facturaYSuRetencion();
    const { resultado } = await e.registrarConstancia.ejecutar(e.operador, constancia([retencion.id]));

    await expect(e.abrirArchivo.ejecutar(e.operador, resultado.id)).rejects.toThrow(RecursoNoEncontrado);
    e.documentos.errorAlRevisar = new Error('PDF dañado');
    await expect(
      e.subirArchivo.ejecutar(e.operador, { constanciaId: resultado.id, contenido, nombre: null }),
    ).rejects.toThrow('PDF dañado');
    expect(e.documentos.guardados.size).toBe(0);
    e.documentos.errorAlRevisar = null;
    await e.anularConstancia.ejecutar(e.operador, { constanciaId: resultado.id, motivo: 'x' });
    await expect(
      e.subirArchivo.ejecutar(e.operador, { constanciaId: resultado.id, contenido, nombre: null }),
    ).rejects.toThrow(ConstanciaAnulada);
  });
});
