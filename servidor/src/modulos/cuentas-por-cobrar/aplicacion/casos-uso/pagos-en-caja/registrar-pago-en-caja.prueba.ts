import { beforeEach, describe, expect, it } from 'vitest';
import {
  CorrelativosEnMemoria,
  operadorDePrueba,
  PublicadorEventosEnMemoria,
  RelojFijo,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { FuncionesEnMemoria, guardiaDePrueba, TODO_ENCENDIDO } from '../../funciones/dobles-de-funciones.soporte.js';
import type { ConsultasDePagosEnCaja } from '../../puertos/puertos-de-pagos-en-caja.js';
import type { PeticionDePagoEnCaja } from '../../dto/pago-en-caja.dto.js';
import { TurnosEnMemoria } from '../../../pruebas/dobles-de-cajas.js';
import { CatalogoEnMemoria, MovimientosEnMemoria } from '../../../pruebas/dobles-de-movimientos.js';
import { EscenarioDeCobros, HOY_DE_PRUEBA } from '../../../pruebas/escenario-de-cobros.js';
import { Turno } from '../../../dominio/turno.js';
import type { MedioDeCajaParaCobrar } from '../../../dominio/cobros/medios-de-caja.js';
import { RegistrarPagoEnCaja } from './registrar-pago-en-caja.js';

const operador = operadorDePrueba();
const MEDIO = crypto.randomUUID();

let e: EscenarioDeCobros;
let turnos: TurnosEnMemoria;
let movimientos: MovimientosEnMemoria;
let turnoId: string;
let publicador: PublicadorEventosEnMemoria;

const EFECTIVO: MedioDeCajaParaCobrar = {
  id: MEDIO,
  nombre: 'Efectivo',
  claveDeSistema: 'efectivo',
  esEfectivo: true,
  pideReferencia: false,
  activo: true,
};

/** Los recibos ya guardados se leen de los dobles de cobros y movimientos. */
const pagos = (): ConsultasDePagosEnCaja => ({
  medio: async () => EFECTIVO,
  medios: async () => [EFECTIVO],
  turnosAbiertos: async () => [],
  buscarClientes: async () => [],
  delTurno: async () => [],
  delPagoDelCobro: async () => [],
  delPagoConClave: async (clave) => {
    const movimiento = movimientos.registros.find((m) => m.instantanea().claveDeIdempotencia === clave);
    if (!movimiento) return null;
    const recibos = e.cobros.cobros.map((c) => ({
      cobroId: c.id,
      clienteId: c.clienteId,
      montoCentavos: c.montoCentavos,
    }));
    return { hashDelContenido: movimiento.instantanea().hashDelContenido, registradoPor: operador.usuarioId, recibos };
  },
});

beforeEach(() => {
  e = new EscenarioDeCobros();
  turnos = new TurnosEnMemoria();
  movimientos = new MovimientosEnMemoria();
  publicador = new PublicadorEventosEnMemoria();
  const turno = Turno.abrir({
    empresaId: Identificador.desde(operador.empresaId),
    cajaId: crypto.randomUUID(),
    responsableId: operador.usuarioId,
    fondoInicial: '100.00',
    numero: 1,
    anioDeNumero: 0,
    fechaDeOperacion: HOY_DE_PRUEBA,
  });
  turnos.registros.push(turno);
  turnoId = turno.id.valor;
});

function caso(funciones = TODO_ENCENDIDO, caja = true): RegistrarPagoEnCaja {
  const catalogo = new CatalogoEnMemoria();
  catalogo.medios.set(MEDIO, { id: MEDIO, clase: 'efectivo', activo: true } as never);
  e.entorno.cajaEncendida = async () => caja;
  return new RegistrarPagoEnCaja({
    guardia: guardiaDePrueba(undefined, new FuncionesEnMemoria(funciones)),
    publicadorEventos: publicador,
    reloj: new RelojFijo(HOY_DE_PRUEBA),
    correlativos: new CorrelativosEnMemoria(),
    turnos,
    movimientos,
    catalogo,
    pagos: pagos(),
    documentos: e.documentos,
    consultas: e.consultas,
    cobros: e.cobros,
    lecturas: e.cobros,
    numerador: e.numerador,
    deudas: e.deudas,
    libro: e.libro,
    entorno: e.entorno,
    configuracion: e.configuracion,
    cargaInicial: e.cargaInicial,
  });
}

const pedido = (
  lineas: Array<[string, string]>,
  monto: string,
  cambios: Partial<PeticionDePagoEnCaja> = {},
): PeticionDePagoEnCaja => ({
  turnoId,
  clienteId: e.cliente,
  medioId: MEDIO,
  monto,
  aplicaciones: lineas.map(([cargoId, abono]) => ({ cargoId, monto: abono })),
  claveDeIdempotencia: crypto.randomUUID(),
  ...cambios,
});

const deControl = () =>
  e.documentos.sembrar({
    clienteId: e.cliente,
    origen: 'venta_de_control',
    tipo: 'comprobante_interno',
    documentoId: null,
    totalCentavos: 5000,
  });

describe('pago en caja (§6.3)', () => {
  it('un pago mixto deja dos movimientos y dos recibos agrupados, cada uno con su deuda', async () => {
    const factura = e.factura();
    const comprobante = deControl();
    e.deudas.deudas.set('cobro', 11200);
    e.deudas.deudas.set('pago_de_control', 5000);
    const resultado = await caso().ejecutar(
      operador,
      pedido(
        [
          [factura.id, '100.00'],
          [comprobante.id, '50.00'],
        ],
        '150.00',
      ),
    );
    expect(resultado.recibos).toMatchObject([
      { claseDeRecibo: 'cobro', numeroImpreso: 'RC-000001', monto: '100.00', saldoNuevo: '12.00' },
      { claseDeRecibo: 'pago_de_control', numeroImpreso: 'RP-000001', monto: '50.00', saldoNuevo: '0.00' },
    ]);
    expect(resultado.recibos[0]!.grupoDePagoId).toBe(resultado.recibos[1]!.grupoDePagoId);
    expect(resultado.recibos[0]!.grupoDePagoId).not.toBeNull();
    // En la caja todo cuenta desde la fecha del cobro.
    const fechas = publicador.publicados.map((evento) => {
      const { fecha, aplicaciones } = evento.datos as { fecha: string; aplicaciones: { fecha: string }[] };
      return [fecha, ...aplicaciones.map((aplicacion) => aplicacion.fecha)];
    });
    expect(fechas).toEqual([
      [HOY_DE_PRUEBA, HOY_DE_PRUEBA],
      [HOY_DE_PRUEBA, HOY_DE_PRUEBA],
    ]);
    expect(movimientos.registros.map((m) => m.instantanea())).toMatchObject([
      { tipo: 'abono_de_cartera', montoEnCentavos: 10000, referencia: null },
      { tipo: 'abono_de_cartera', montoEnCentavos: 5000, claveDeIdempotencia: null },
    ]);
    expect(e.libro.ordenes).toEqual([{ documentoId: factura.documentoId, procesado: true }]);
  });

  it('repetir la clave devuelve los mismos recibos; con otro contenido u otra persona se rechaza', async () => {
    const comprobante = deControl();
    const solicitud = pedido([[comprobante.id, '20.00']], '20.00');
    const primero = await caso().ejecutar(operador, solicitud);
    const segundo = await caso().ejecutar(operador, solicitud);
    expect(segundo.recibos).toEqual(primero.recibos);
    expect(movimientos.registros).toHaveLength(1);
    const otroContenido = [
      { monto: '21.00' },
      { referencia: 'Boleta 1' },
      { turnoId: crypto.randomUUID() },
      { medioId: crypto.randomUUID() },
      { aplicaciones: [{ cargoId: comprobante.id, monto: '19.00' }] },
      { claseDelSaldoAFavor: 'cobro' as const },
    ];
    const reutilizada = {
      codigo: 'clave_de_idempotencia_reutilizada',
      message: expect.stringContaining('otros datos'),
    };
    for (const cambio of otroContenido) {
      await expect(caso().ejecutar(operador, { ...solicitud, ...cambio })).rejects.toMatchObject(reutilizada);
    }
    const otraPersona = { ...operador, usuarioId: crypto.randomUUID() };
    await expect(caso().ejecutar(otraPersona, solicitud)).rejects.toMatchObject(reutilizada);
    expect(movimientos.registros).toHaveLength(1);
  });

  it('reenviar lo mismo cuando un cargo ya quedó pagado y el turno cerrado devuelve los recibos', async () => {
    const [pagado, abonado] = [deControl(), deControl()];
    const solicitud = pedido(
      [
        [pagado.id, '50.00'],
        [abonado.id, '10.00'],
      ],
      '60.00',
    );
    const primero = await caso().ejecutar(operador, solicitud);
    turnos.registros[0]!.cerrar();
    const segundo = await caso().ejecutar(operador, solicitud);
    expect(segundo.recibos).toEqual(primero.recibos);
    expect(movimientos.registros).toHaveLength(1);
  });

  it('con la fecha de inicio por llegar solo cobra lo del libro: ni saldos iniciales ni dinero sin documento', async () => {
    e.cargaInicial.fechaDeInicio = '2026-04-01';
    const inicial = e.documentos.sembrar({
      clienteId: e.cliente,
      origen: 'saldo_inicial',
      documentoId: null,
      totalCentavos: 5000,
    });
    const delLibro = e.factura();
    const sobrante = { anticipo: { naturaleza: 'bien' as const }, claseDelSaldoAFavor: 'cobro' as const };
    const antes = { codigo: 'fecha_anterior_al_inicio' };
    await expect(caso().ejecutar(operador, pedido([[inicial.id, '10.00']], '10.00'))).rejects.toMatchObject(antes);
    await expect(caso().ejecutar(operador, pedido([], '10.00', sobrante))).rejects.toMatchObject(antes);
    const conSobrante = pedido([[delLibro.id, '10.00']], '15.00', sobrante);
    await expect(caso().ejecutar(operador, conSobrante)).rejects.toMatchObject(antes);
    expect(movimientos.registros).toHaveLength(0);

    await caso().ejecutar(operador, pedido([[delLibro.id, '10.00']], '10.00'));
    expect(movimientos.registros).toHaveLength(1);
    e.cargaInicial.fechaDeInicio = HOY_DE_PRUEBA;
    await caso().ejecutar(operador, pedido([[inicial.id, '10.00']], '10.00'));
    expect(movimientos.registros).toHaveLength(2);
  });

  it('no cobra sin la cartera o la caja, ni en un turno cerrado', async () => {
    const solicitud = pedido([[deControl().id, '10.00']], '10.00');
    const sinCartera = { ...TODO_ENCENDIDO, cartera: false };
    await expect(caso(sinCartera).ejecutar(operador, solicitud)).rejects.toMatchObject({
      codigo: 'cartera_no_disponible',
    });
    await expect(caso(TODO_ENCENDIDO, false).ejecutar(operador, solicitud)).rejects.toMatchObject({
      codigo: 'caja_no_disponible',
    });
    turnos.registros[0]!.cerrar();
    await expect(caso().ejecutar(operador, solicitud)).rejects.toMatchObject({ codigo: 'turno_no_abierto' });
    expect(movimientos.registros).toHaveLength(0);
  });
});
