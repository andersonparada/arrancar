import { beforeEach, describe, expect, it } from 'vitest';
import { operadorDePrueba, RelojFijo } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';
import { BancoDelRechazoEnMemoria, RechazosEnMemoria } from '../../../pruebas/dobles-de-rechazos.js';
import { EscenarioDeCobros, HOY_DE_PRUEBA } from '../../../pruebas/escenario-de-cobros.js';
import { RegistrarChequeRechazado } from './registrar-cheque-rechazado.js';

const operador = operadorDePrueba();
let escenario: EscenarioDeCobros;
let rechazos: RechazosEnMemoria;
let banco: BancoDelRechazoEnMemoria;
let conMovimientos: boolean;

beforeEach(() => {
  escenario = new EscenarioDeCobros();
  rechazos = new RechazosEnMemoria(escenario.cobros);
  banco = new BancoDelRechazoEnMemoria();
  conMovimientos = false;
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
    movimientos: { tieneMovimientosVigentes: async () => conMovimientos },
    banco,
    libro: escenario.libro,
    entorno: escenario.entorno,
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

  it('no registra nada si de lo que sobró ya se devolvió dinero', async () => {
    const { cobro } = await chequeDepositado();
    rechazos.conDevoluciones = true;

    await expect(caso().ejecutar(operador, { cobroId: cobro.id, motivo: 'Sin fondos' })).rejects.toMatchObject({
      codigo: 'cobro_con_devoluciones',
    });
    expect(banco.debitos).toEqual([]);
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
});
