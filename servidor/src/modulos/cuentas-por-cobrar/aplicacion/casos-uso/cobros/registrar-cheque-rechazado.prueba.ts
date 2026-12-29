import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba, RelojFijo } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';
import {
  AplicacionesVigentesEnMemoria,
  BancoDelRechazoEnMemoria,
  RechazosEnMemoria,
} from '../../../pruebas/dobles-de-rechazos.js';
import { EscenarioDeCobros, HOY_DE_PRUEBA } from '../../../pruebas/escenario-de-cobros.js';
import { AjustesEnMemoria, CrucesEnMemoria } from '../../../pruebas/dobles-de-saldos.js';
import { RegistrarChequeRechazado } from './registrar-cheque-rechazado.js';

const operador = operadorDePrueba();
let escenario: EscenarioDeCobros;
let rechazos: RechazosEnMemoria;
let banco: BancoDelRechazoEnMemoria;
let conMovimientos: boolean;
let ajustes: AjustesEnMemoria;
let cruces: CrucesEnMemoria;
let anulaciones: AplicacionesVigentesEnMemoria;

beforeEach(() => {
  escenario = new EscenarioDeCobros();
  rechazos = new RechazosEnMemoria(escenario.cobros);
  banco = new BancoDelRechazoEnMemoria();
  conMovimientos = false;
  ajustes = new AjustesEnMemoria();
  cruces = new CrucesEnMemoria();
  anulaciones = new AplicacionesVigentesEnMemoria(escenario.cobros);
});

const caso = () =>
  new RegistrarChequeRechazado({
    guardia: guardiaDePrueba(),
    publicadorEventos: escenario.publicador,
    auditoria: escenario.auditoria,
    reloj: new RelojFijo(HOY_DE_PRUEBA),
    rechazos,
    lecturas: escenario.cobros,
    documentos: escenario.documentos,
    movimientos: {
      tieneMovimientosVigentes: async () => conMovimientos,
      soltarAplicacionesDelAbono: async () => 0,
      movimientosDelCargo: async () => [],
      compensacionDelCargo: async () => null,
    },
    anulaciones,
    ajustes,
    cruces,
    banco,
    libro: escenario.libro,
    entorno: escenario.entorno,
    cargaInicial: escenario.cargaInicial,
  });

async function chequeDepositado() {
  const factura = escenario.factura();
  const cobro = await escenario.caso().ejecutar(
    operador,
    escenario.pedido({
      medio: 'cheque',
      referencia: '5521',
      aplicaciones: [{ cargoId: factura.id, monto: '112.00' }],
    }),
  );
  escenario.libro.ordenes = [];
  return { factura, cobro };
}

describe('registrar un cheque rechazado', () => {
  it('debita en la cuenta del depósito, deja el cobro rechazado, audita y publica', async () => {
    const { factura, cobro } = await chequeDepositado();

    const rechazado = await caso().ejecutar(operador, { cobroId: cobro.id, motivo: ' Sin fondos ' });

    expect(banco.debitos).toEqual([
      expect.objectContaining({ cuentaBancariaId: banco.cuenta, montoCentavos: 11200, referencia: '5521' }),
    ]);
    expect(rechazado).toMatchObject({
      estado: 'rechazado',
      rechazo: { fecha: HOY_DE_PRUEBA, motivo: 'Sin fondos' },
      aplicado: '0.00',
    });
    expect(escenario.auditoria.entradas.at(-1)).toMatchObject({
      recurso: 'cuentas-por-cobrar.cobros',
      accion: 'anular',
      anterior: { causa: 'rechazo', aplicaciones: [expect.objectContaining({ cargoId: factura.id })] },
    });
    expect(escenario.publicador.publicados.at(-1)).toMatchObject({ nombre: 'cuentas-por-cobrar.cobro_rechazado' });
  });

  it('un cargo que sigue con movimientos (una retención) no vuelve a pendiente en el libro', async () => {
    conMovimientos = true;
    const { cobro } = await chequeDepositado();

    await caso().ejecutar(operador, { cobroId: cobro.id, motivo: 'Sin fondos' });

    expect(escenario.libro.ordenes).toEqual([]);
  });

  it('de lo ya devuelto nace un cargo, con su aviso, su auditoría y en el evento', async () => {
    const { cobro } = await chequeDepositado();
    const linea = { lineaId: 'linea', devolucionId: 'devolucion', cobroId: cobro.id, numero: '12/2026' };
    rechazos.devueltas = [{ ...linea, fecha: '2999-01-07', medio: 'efectivo', montoCentavos: 2000 }];

    const rechazado = await caso().ejecutar(operador, { cobroId: cobro.id, motivo: 'Sin fondos' });

    const cargo = escenario.documentos.lista.at(-1)!;
    expect(cargo).toMatchObject({
      tipo: 'devolucion_por_cobrar',
      numero: '12/2026',
      totalCentavos: 2000,
      fechaEmision: '2999-01-07',
      vencimiento: '2999-01-07',
    });
    expect(rechazado.avisos?.[0]).toContain('El cliente debe además Q20.00 que ya se le habían devuelto');
    expect(escenario.auditoria.entradas.at(-1)).toMatchObject({
      anterior: { cargosPorLoDevuelto: [{ id: cargo.id, monto: '20.00' }] },
    });
    expect(escenario.publicador.publicados.at(-1)).toMatchObject({
      datos: { devoluciones: [{ cargoId: cargo.id, montoCentavos: 2000, fecha: '2999-01-07' }] },
    });
  });

  it('sin Bancos no hay débito y el cargo por lo devuelto nace igual', async () => {
    const { cobro } = await chequeDepositado();
    escenario.cobros.cobros[0]!.movimientoId = null;
    escenario.entorno.bancos = false;
    const linea = { lineaId: 'linea', devolucionId: 'devolucion', cobroId: cobro.id, numero: '1/2026' };
    rechazos.devueltas = [{ ...linea, fecha: HOY_DE_PRUEBA, medio: 'efectivo', montoCentavos: 500 }];

    await caso().ejecutar(operador, { cobroId: cobro.id, motivo: 'Sin fondos' });

    expect(banco.debitos).toEqual([]);
    expect(escenario.documentos.lista.at(-1)).toMatchObject({ tipo: 'devolucion_por_cobrar', totalCentavos: 500 });
  });

  it('no se rechaza dos veces ni un cobro que no existe', async () => {
    const { cobro } = await chequeDepositado();
    await caso().ejecutar(operador, { cobroId: cobro.id, motivo: 'Sin fondos' });

    await expect(caso().ejecutar(operador, { cobroId: cobro.id, motivo: 'Otra vez' })).rejects.toMatchObject({
      codigo: 'cobro_no_vigente',
    });
    await expect(caso().ejecutar(operador, { cobroId: crypto.randomUUID(), motivo: 'x' })).rejects.toThrow('cobro');
    expect(banco.debitos).toHaveLength(1);
  });

  it('un cargo que se queda sin movimientos vuelve a pendiente en el libro', async () => {
    const { factura, cobro } = await chequeDepositado();

    await caso().ejecutar(operador, { cobroId: cobro.id, motivo: 'Sin fondos' });

    expect(escenario.libro.ordenes).toEqual([{ documentoId: factura.documentoId, procesado: false }]);
  });

  it('anula la diferencia perdonada y el cruce, cada uno auditado y con su evento', async () => {
    const { factura, cobro } = await chequeDepositado();
    const comun = { clienteId: cobro.clienteId, cobroId: cobro.id, fecha: HOY_DE_PRUEBA, motivo: 'm' };
    const ajuste = await ajustes.agregar({ ...comun, id: 'aj', documentoId: factura.id, montoCentavos: 50 });
    const piezas = { id: 'cr', numero: 1, anioDeNumero: 2026, cargoId: factura.id, montoCentavos: 11200 };
    const cruce = await cruces.agregar({ ...comun, ...piezas });
    anulaciones.cruces.set(factura.id, cruce.id);

    await caso().ejecutar(operador, { cobroId: cobro.id, motivo: 'Sin fondos' });

    expect(ajustes.lista).toEqual([expect.objectContaining({ id: ajuste.id, estado: 'anulado' })]);
    expect(cruces.lista).toEqual([expect.objectContaining({ id: cruce.id, estado: 'anulado' })]);
    expect(escenario.auditoria.entradas.map(({ recurso }) => recurso)).toEqual(
      expect.arrayContaining(['cuentas-por-cobrar.ajustes', 'cuentas-por-cobrar.cruces']),
    );
    expect(escenario.publicador.publicados.slice(-3).map(({ nombre }) => nombre)).toEqual([
      'cuentas-por-cobrar.cobro_rechazado',
      'cuentas-por-cobrar.ajuste_anulado',
      'cuentas-por-cobrar.saldo_a_favor_desaplicado',
    ]);
  });

  it('el evento dice el medio, la venta, dónde estaba el dinero y lo que vuelve a deberse', async () => {
    const { factura, cobro } = await chequeDepositado();
    escenario.cobros.cobros[0]!.ventaId = 'venta-1';

    await caso().ejecutar(operador, { cobroId: cobro.id, motivo: 'Sin fondos' });

    expect(escenario.publicador.publicados.at(-1)).toMatchObject({
      datos: {
        cobroId: cobro.id,
        medio: 'cheque',
        ventaId: 'venta-1',
        destinoDelDinero: 'banco',
        montoCentavos: 11200,
        aplicaciones: [{ cargoId: factura.id, montoCentavos: 11200, fecha: HOY_DE_PRUEBA }],
        saldoAFavorCentavos: 0,
        esAnticipo: false,
      },
    });
  });

  it('lo aplicado con saldo a favor vuelve en su propio evento, sin salir antes de su fecha', async () => {
    const { factura, cobro } = await chequeDepositado();
    anulaciones.despues.set(factura.id, '2999-01-01');
    const antes = { clienteId: cobro.clienteId, cobroId: cobro.id, motivo: 'm' };
    await ajustes.agregar({ ...antes, id: 'aj', documentoId: factura.id, montoCentavos: 50, fecha: '2000-01-01' });

    await caso().ejecutar(operador, { cobroId: cobro.id, motivo: 'Sin fondos' });

    const publicados = escenario.publicador.publicados.slice(-3);
    expect(publicados.map(({ datos }) => datos)).toMatchObject([
      { aplicaciones: [], saldoAFavorCentavos: 11200, fechaDeRechazo: HOY_DE_PRUEBA },
      { fechaDeAnulacion: HOY_DE_PRUEBA },
      { cargoId: factura.id, montoCentavos: 11200, fecha: '2999-01-01', cruceId: null },
    ]);
  });

  it('con el turno abierto pregunta si el cheque ya salió y solo acepta que sí', async () => {
    const { cobro } = await chequeDepositado();
    rechazos.responsableDelTurno = 'Ana Pérez';
    const rechazar = (yaSalioDeLaCaja?: boolean) =>
      caso().ejecutar(operador, { cobroId: cobro.id, motivo: 'Sin fondos', yaSalioDeLaCaja });

    await expect(rechazar()).rejects.toMatchObject({ codigo: 'cheque_en_turno_sin_respuesta' });
    await expect(rechazar(false)).rejects.toMatchObject({ codigo: 'cheque_sigue_en_la_caja' });
    expect(banco.debitos).toEqual([]);
    await expect(rechazar(true)).resolves.toMatchObject({ estado: 'rechazado' });
    expect(escenario.auditoria.entradas.at(-1)).toMatchObject({ anterior: { yaSalioDeLaCaja: true } });
  });

  it('sin pregunta, la auditoría no dice que se declaró que ya salió, aunque se mande', async () => {
    const { cobro } = await chequeDepositado();

    await caso().ejecutar(operador, { cobroId: cobro.id, motivo: 'Sin fondos', yaSalioDeLaCaja: true });

    expect(escenario.auditoria.entradas.at(-1)?.anterior).not.toHaveProperty('yaSalioDeLaCaja');
  });
});
