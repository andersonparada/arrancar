import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { TEXTOS_DEL_RECIBO } from '../../../dominio/cobros/numero-del-recibo.js';
import { reciboDeCobroDto } from '../../dto/cobro.dto.js';
import { EscenarioDeCobros } from '../../../pruebas/escenario-de-cobros.js';

const operador = operadorDePrueba();
let e: EscenarioDeCobros;

beforeEach(() => {
  e = new EscenarioDeCobros();
});

describe('cobro con depósito', () => {
  it('ordena la nota a Bancos, aplica al cargo, numera el recibo y avisa a Libro de ventas', async () => {
    const cargo = e.factura();
    const cobro = await e
      .caso()
      .ejecutar(operador, e.pedido({ aplicaciones: [{ cargoId: cargo.id, monto: '112.00' }], referencia: 'Boleta 9' }));
    expect(cobro).toMatchObject({
      numeroImpreso: 'RC-000001',
      forma: 'deposito',
      monto: '112.00',
      saldoAFavor: '0.00',
    });
    expect(cobro.aplicaciones).toEqual([expect.objectContaining({ documento: 'A-1', monto: '112.00' })]);
    expect(e.banco.depositos).toEqual([
      expect.objectContaining({ montoCentavos: 11200, beneficiario: 'Distribuidora Quiroa', referencia: 'Boleta 9' }),
    ]);
    expect(cobro.movimientoId).not.toBeNull();
    expect(e.libro.ordenes).toEqual([{ documentoId: cargo.documentoId, procesado: true }]);
    expect(e.publicador.nombres()).toEqual(['cuentas-por-cobrar.cobro_registrado']);
  });

  it('lo que sobra queda a favor del cliente y lo dice; sin cargos es un anticipo con su aviso', async () => {
    const cargo = e.factura(5000);
    const parcial = await e
      .caso()
      .ejecutar(operador, e.pedido({ aplicaciones: [{ cargoId: cargo.id, monto: '50.00' }] }));
    expect(parcial.saldoAFavor).toBe('62.00');
    expect(parcial.avisos).toEqual([expect.stringContaining('Quedan Q62.00 a favor')]);
    const anticipo = await e
      .caso()
      .ejecutar(operador, e.pedido({ anticipo: { naturaleza: 'servicio', fechaPactadaDePrestacion: '2026-08-01' } }));
    expect(anticipo.anticipo).toMatchObject({ naturaleza: 'servicio', fechaPactadaDePrestacion: '2026-08-01' });
    expect(anticipo.avisos.some((aviso) => aviso.includes('Criterio SAT 1-2023'))).toBe(true);
    expect(anticipo.avisos).toHaveLength(3);
  });

  it('un cobro sin cargos sin decir qué es, o con la cuenta bancaria sin elegir, se rechaza antes de tocar Bancos', async () => {
    await expect(e.caso().ejecutar(operador, e.pedido())).rejects.toMatchObject({ codigo: 'anticipo_sin_naturaleza' });
    const sinCuenta = e.pedido({ cuentaBancariaId: undefined, anticipo: { naturaleza: 'bien' } });
    await expect(e.caso().ejecutar(operador, sinCuenta)).rejects.toMatchObject({ codigo: 'dato_de_cobro_faltante' });
    expect(e.banco.depositos).toHaveLength(0);
    expect(e.cobros.cobros).toHaveLength(0);
  });

  it('rechaza aplicar más que el saldo, más que lo cobrado, un cargo de otro cliente o mezclar control y fiscal', async () => {
    const cargo = e.factura(5000);
    const aplicar = (cargoId: string, monto: string, cobrado = '112.00') =>
      e.caso().ejecutar(operador, e.pedido({ monto: cobrado, aplicaciones: [{ cargoId, monto }] }));
    await expect(aplicar(cargo.id, '60.00')).rejects.toMatchObject({ codigo: 'aplicacion_excede_el_saldo' });
    await expect(aplicar(cargo.id, '50.00', '40.00')).rejects.toMatchObject({ codigo: 'aplicacion_excede_el_cobro' });
    const ajeno = e.documentos.sembrar({ clienteId: crypto.randomUUID() });
    await expect(aplicar(ajeno.id, '1.00')).rejects.toMatchObject({ codigo: 'cargo_no_disponible' });
    const deControl = e.documentos.sembrar({
      clienteId: e.cliente,
      origen: 'venta_de_control',
      tipo: 'comprobante_interno',
    });
    const mezcla = [cargo, deControl].map(({ id }) => ({ cargoId: id, monto: '1.00' }));
    await expect(e.caso().ejecutar(operador, e.pedido({ aplicaciones: mezcla }))).rejects.toMatchObject({
      codigo: 'recibos_de_dos_clases',
    });
    expect(e.cobros.cobros).toHaveLength(0);
  });

  it('rechaza una fecha futura o anterior al documento que cobra, y un cliente que no existe', async () => {
    const cargo = e.factura();
    const con = (fecha: string) =>
      e.caso().ejecutar(operador, e.pedido({ fecha, aplicaciones: [{ cargoId: cargo.id, monto: '10.00' }] }));
    await expect(con('2026-03-21')).rejects.toMatchObject({ codigo: 'fecha_de_cobro_invalida' });
    await expect(con('2026-03-09')).rejects.toMatchObject({ codigo: 'fecha_de_cobro_invalida' });
    const ajeno = e.pedido({ clienteId: crypto.randomUUID() });
    await expect(e.caso().ejecutar(operador, ajeno)).rejects.toMatchObject({ codigo: 'no_encontrado' });
  });
});

describe('cobro de un comprobante de control en la oficina', () => {
  it('sale con recibo de pago, numerado aparte, y con la deuda de control antes y después', async () => {
    const comprobante = {
      origen: 'venta_de_control',
      tipo: 'comprobante_interno',
      documentoId: null,
      totalCentavos: 5000,
    } as const;
    const cargo = e.documentos.sembrar({ clienteId: e.cliente, ...comprobante });
    e.deudas.deudas.set('pago_de_control', 8000);
    const recibo = await e
      .caso()
      .ejecutar(operador, e.pedido({ monto: '50.00', aplicaciones: [{ cargoId: cargo.id, monto: '50.00' }] }));
    expect(recibo).toMatchObject({ claseDeRecibo: 'pago_de_control', numeroImpreso: 'RP-000001' });
    expect(e.cobros.cobros[0]).toMatchObject({ saldoAnteriorCentavos: 8000, saldoNuevoCentavos: 3000 });
    expect(e.libro.ordenes).toEqual([]);
  });
});

describe('diferencia menor al cobrar', () => {
  it('lo perdonado también baja el saldo nuevo del recibo: la factura queda saldada', async () => {
    const cargo = e.factura(30000);
    e.deudas.deudas.set('cobro', 30000);
    const pedido = e.pedido({
      monto: '299.50',
      aplicaciones: [{ cargoId: cargo.id, monto: '299.50' }],
      diferenciasMenores: [{ cargoId: cargo.id, monto: '0.50' }],
      puedeAjustar: true,
    });
    await e.caso().ejecutar(operador, pedido);
    expect(e.cobros.cobros[0]).toMatchObject({ saldoAnteriorCentavos: 30000, saldoNuevoCentavos: 0 });
  });
});

describe('cobro con una nota ligada', () => {
  it('usa el monto de la nota, la liga a un solo cobro y no toca Bancos', async () => {
    const cargo = e.factura();
    const nota = e.notas.sembrar({ montoCentavos: 11200 });
    const pedirla = () =>
      e.caso().ejecutar(
        operador,
        e.pedido({
          forma: 'nota_ligada',
          movimientoId: nota.movimientoId,
          monto: undefined,
          cuentaBancariaId: undefined,
          aplicaciones: [{ cargoId: cargo.id, monto: '112.00' }],
        }),
      );
    const cobro = await pedirla();
    expect(cobro).toMatchObject({ forma: 'nota_ligada', monto: '112.00', movimientoId: nota.movimientoId });
    expect(e.banco.depositos).toHaveLength(0);
    await expect(pedirla()).rejects.toMatchObject({ codigo: 'nota_ya_ligada' });
  });

  it('rechaza una nota que no es ligable o un monto distinto del de la nota', async () => {
    const mala = e.notas.sembrar({ ligable: false });
    const buena = e.notas.sembrar({ montoCentavos: 5000 });
    const con = (movimientoId: string, monto?: string) =>
      e
        .caso()
        .ejecutar(operador, e.pedido({ forma: 'nota_ligada', movimientoId, monto, anticipo: { naturaleza: 'bien' } }));
    await expect(con(mala.movimientoId)).rejects.toMatchObject({ codigo: 'nota_no_ligable' });
    await expect(con(crypto.randomUUID())).rejects.toMatchObject({ codigo: 'nota_no_ligable' });
    await expect(con(buena.movimientoId, '60.00')).rejects.toMatchObject({ codigo: 'monto_de_cobro_invalido' });
  });
});

describe('cobro solo con retenciones', () => {
  const sinDinero = {
    forma: 'solo_retenciones' as const,
    medio: undefined,
    monto: undefined,
    cuentaBancariaId: undefined,
  };

  it('baja el saldo del cargo sin dinero, marca la retención descontada y deja saldo a favor en cero', async () => {
    const cargo = e.factura();
    const disponible = e.retencion(cargo.documentoId);
    e.retenciones.disponibles = [disponible];
    const cobro = await e
      .caso()
      .ejecutar(operador, e.pedido({ ...sinDinero, retenciones: [{ retencionId: disponible.retencionId }] }));
    expect(cobro).toMatchObject({ monto: '0.00', medio: null, retenido: '12.00', movimientoId: null });
    expect(cobro.retenciones).toEqual([expect.objectContaining({ documento: 'A-1', monto: '12.00' })]);
    expect(e.retenciones.descontadas).toEqual([
      { retencionId: disponible.retencionId, cobroId: cobro.id, fecha: '2026-03-20' },
    ]);
    expect(e.banco.depositos).toHaveLength(0);
  });

  it('rechaza una retención que no está disponible, o sin retenciones, o que pasa el saldo', async () => {
    const cargo = e.factura(1000);
    await expect(e.caso().ejecutar(operador, e.pedido(sinDinero))).rejects.toMatchObject({ codigo: 'cobro_sin_nada' });
    const inexistente = e.pedido({ ...sinDinero, retenciones: [{ retencionId: crypto.randomUUID() }] });
    await expect(e.caso().ejecutar(operador, inexistente)).rejects.toMatchObject({ codigo: 'retencion_no_disponible' });
    const grande = e.retencion(cargo.documentoId, 2000);
    e.retenciones.disponibles = [grande];
    const pasaElSaldo = e.pedido({ ...sinDinero, retenciones: [{ retencionId: grande.retencionId }] });
    await expect(e.caso().ejecutar(operador, pasaElSaldo)).rejects.toMatchObject({
      codigo: 'retencion_excede_el_saldo',
    });
  });

  it('informa una retención nueva a Libro de ventas y la aplica junto con el dinero del cobro', async () => {
    const cargo = e.factura();
    const cobro = await e.caso().ejecutar(
      operador,
      e.pedido({
        monto: '100.00',
        aplicaciones: [{ cargoId: cargo.id, monto: '100.00' }],
        retencionesNuevas: [{ cargoId: cargo.id, regla: 'iva_otro_agente', base: '100.00', monto: '12.00' }],
      }),
    );
    expect(e.retenciones.informadas).toEqual([
      expect.objectContaining({ documentoId: cargo.documentoId, montoCentavos: 1200, baseCentavos: 10000 }),
    ]);
    expect(cobro).toMatchObject({ aplicado: '100.00', retenido: '12.00' });
  });

  it('lleva a la respuesta los avisos fiscales que Libro de ventas dio al informar la retención', async () => {
    e.retenciones.avisosAlInformar = ['Retención indebida: el régimen de la empresa no la admite.'];
    const cargo = e.factura();
    const cobro = await e.caso().ejecutar(
      operador,
      e.pedido({
        monto: '100.00',
        aplicaciones: [{ cargoId: cargo.id, monto: '100.00' }],
        retencionesNuevas: [{ cargoId: cargo.id, regla: 'iva_otro_agente', base: '100.00', monto: '12.00' }],
      }),
    );
    expect(cobro.avisos).toContain('Retención indebida: el régimen de la empresa no la admite.');
  });
});

describe('clase del recibo de un anticipo en la oficina (§24.8-I)', () => {
  const anticipo = { anticipo: { naturaleza: 'bien' as const } };

  it('sin cargos es obligatoria: el servidor no supone «cobro»', async () => {
    const sinClase = e.pedido({ ...anticipo, claseDelSaldoAFavor: undefined });
    await expect(e.caso().ejecutar(operador, sinClase)).rejects.toMatchObject({
      codigo: 'clase_del_saldo_obligatoria',
    });
    expect(e.cobros.cobros).toHaveLength(0);
  });

  it.each([
    ['cobro', 'RC-000001', 'Recibo de cobro'],
    ['pago_de_control', 'RP-000001', 'Recibo de pago'],
  ] as const)('con la clase %s sale con su numeración, título y leyenda', async (clase, numero, titulo) => {
    const cobro = await e.caso().ejecutar(operador, e.pedido({ ...anticipo, claseDelSaldoAFavor: clase }));
    const fila = (await e.cobros.buscar(cobro.id))!;
    const recibo = reciboDeCobroDto(fila, { aplicaciones: [], retenciones: [], diferencias: [] });
    expect(recibo).toMatchObject({ claseDeRecibo: clase, numeroImpreso: numero, titulo });
    expect(recibo.leyenda).toBe(TEXTOS_DEL_RECIBO[clase].leyenda);
  });
});

describe('cobro fechado antes de que se reabriera el saldo', () => {
  const cobrar = () => {
    const cargo = e.factura();
    const pedido = e.pedido({ fecha: '2026-03-15', aplicaciones: [{ cargoId: cargo.id, monto: '112.00' }] });
    return e.caso().ejecutar(operador, pedido);
  };

  it('conserva la fecha del recibo, se aplica desde que cabe y avisa', async () => {
    e.cabida.reabiertoEl = '2026-03-20';
    const cobro = await cobrar();
    expect(cobro).toMatchObject({ fecha: '2026-03-15' });
    expect(e.cobros.aplicaciones).toEqual([expect.objectContaining({ fecha: '2026-03-20' })]);
    expect(cobro.avisos).toEqual([expect.stringContaining('se reabrió el 20/03/2026')]);
  });

  it('con la empresa en «bloquear» no se registra', async () => {
    e.cabida.reabiertoEl = '2026-03-20';
    e.configuracion.reapertura = 'bloquear';
    await expect(cobrar()).rejects.toMatchObject({ codigo: 'cobro_antes_de_la_reapertura' });
    expect(e.banco.depositos).toEqual([]);
  });
});
