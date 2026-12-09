import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import {
  AuditoriaEnMemoria,
  CorrelativosEnMemoria,
  RelojFijo,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import {
  MovimientoInvalido,
  MovimientoSinComprobante,
  RequiereInventarios,
} from '../../../dominio/errores-de-movimientos.js';
import { AutorizacionInvalida, AutorizacionRequerida, TurnoNoAbierto } from '../../../dominio/errores-de-turnos.js';
import { Turno } from '../../../dominio/turno.js';
import {
  AutorizacionesDeCajaEnMemoria,
  CatalogoEnMemoria,
  ComprasEnMemoria,
  ControlesFijos,
  FuncionesFijas,
  MovimientosEnMemoria,
} from '../../../pruebas/dobles-de-movimientos.js';
import { TurnosEnMemoria } from '../../../pruebas/dobles-de-cajas.js';
import type { SolicitudDeMovimiento } from '../../dto/movimiento.dto.js';
import type { Autorizantes } from '../../apoyo/autorizaciones/autorizantes.js';
import type { DependenciasDeMovimientos } from '../../apoyo/movimientos/dependencias-de-movimientos.js';
import { hashDeMovimiento } from '../../apoyo/movimientos/hash-de-operaciones-de-caja.js';
import { RegistrarMovimiento } from './registrar-movimiento.js';
import { FuncionesEnMemoria, guardiaDePrueba, TODO_ENCENDIDO } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();
const MEDIO = randomUUID();
const CONCEPTO = randomUUID();
const CAJA = randomUUID();

let turnos: TurnosEnMemoria;
let movimientos: MovimientosEnMemoria;
let autorizaciones: AutorizacionesDeCajaEnMemoria;
let controles: ControlesFijos;
let funciones: FuncionesFijas;
let funcionesDeLaEmpresa: FuncionesEnMemoria;
let compras: ComprasEnMemoria;
let permisos: string[];
let turnoId: string;
let registrar: RegistrarMovimiento;

const solicitud = (cambios: Partial<SolicitudDeMovimiento> = {}): SolicitudDeMovimiento => ({
  turnoId,
  tipo: 'ingreso',
  medioId: MEDIO,
  monto: '50.00',
  conceptoId: CONCEPTO,
  descripcion: null,
  referencia: null,
  fotoArchivoId: null,
  autorizacionId: null,
  claveDeIdempotencia: null,
  compra: null,
  ...cambios,
});

async function abrirTurno(): Promise<string> {
  const turno = Turno.abrir({
    empresaId: Identificador.desde(operador.empresaId),
    cajaId: CAJA,
    responsableId: operador.usuarioId,
    fondoInicial: '100.00',
    numero: 1,
    anioDeNumero: 2026,
    fechaDeOperacion: '2026-11-20',
  });
  await turnos.agregar(turno);
  return turno.id.valor;
}

beforeEach(async () => {
  turnos = new TurnosEnMemoria();
  movimientos = new MovimientosEnMemoria();
  autorizaciones = new AutorizacionesDeCajaEnMemoria();
  controles = new ControlesFijos();
  funciones = new FuncionesFijas();
  funcionesDeLaEmpresa = new FuncionesEnMemoria(TODO_ENCENDIDO);
  compras = new ComprasEnMemoria();
  permisos = ['ingresar', 'gastar', 'comprar', 'retirar'].map((p) => `cuentas-por-cobrar.movimientos.${p}`);
  const catalogo = new CatalogoEnMemoria();
  catalogo.medios.set(MEDIO, { id: MEDIO, clase: 'efectivo', activo: true });
  catalogo.conceptos.set(CONCEPTO, { id: CONCEPTO, tipo: 'ingreso', activo: true });
  catalogo.conceptos.set('gasto', { id: 'gasto', tipo: 'gasto', activo: true });
  turnoId = await abrirTurno();
  const dependencias = {
    guardia: guardiaDePrueba(undefined, funcionesDeLaEmpresa),
    auditoria: new AuditoriaEnMemoria(),
    reloj: new RelojFijo('2026-11-20'),
    correlativos: new CorrelativosEnMemoria(true),
    documentos: {} as never,
    comprobantes: { exigirNuevo: async () => {} },
    permisosDeUsuario: {
      enCuenta: async () => ({ roles: [{ rolId: 'r', nombre: 'R', accesoTotal: false, permisos }], directos: [] }),
    },
    turnos,
    movimientos,
    consultas: movimientos,
    cajas: { obtener: async () => ({ id: CAJA }) },
    catalogo,
    controles,
    funciones,
    autorizaciones,
    autorizantes: {} as Autorizantes,
    compras,
  } as unknown as DependenciasDeMovimientos;
  registrar = new RegistrarMovimiento(dependencias);
});

describe('RegistrarMovimiento: permiso, turno y numeración', () => {
  it('registra un ingreso con su número y bloquea el turno para compartir', async () => {
    const movimiento = await registrar.ejecutar(operador, solicitud());

    expect(movimiento).toMatchObject({
      tipo: 'ingreso',
      monto: '50.00',
      numero: 1,
      anioDeNumero: 2026,
      estado: 'vigente',
    });
    expect(turnos.bloqueos).toEqual(['compartir']);
  });

  it('no registra nada si la empresa no tiene encendida la caja', async () => {
    funciones.caja = false;
    funcionesDeLaEmpresa.actuales = { ...TODO_ENCENDIDO, caja: false };

    await expect(registrar.ejecutar(operador, solicitud())).rejects.toMatchObject({ codigo: 'caja_no_disponible' });
  });

  it('cada tipo exige su propio permiso', async () => {
    permisos = ['cuentas-por-cobrar.movimientos.gastar'];

    await expect(registrar.ejecutar(operador, solicitud())).rejects.toThrow(AccesoDenegado);
  });

  it('rechaza un turno que no existe o ya cerró', async () => {
    await expect(registrar.ejecutar(operador, solicitud({ turnoId: randomUUID() }))).rejects.toThrow(
      RecursoNoEncontrado,
    );

    (await turnos.bloquear(turnoId, 'compartir'))!.cerrar();
    await expect(registrar.ejecutar(operador, solicitud())).rejects.toThrow(TurnoNoAbierto);
  });

  it('rechaza un medio o un concepto que no existen', async () => {
    await expect(registrar.ejecutar(operador, solicitud({ medioId: randomUUID() }))).rejects.toThrow(
      MovimientoInvalido,
    );
    await expect(registrar.ejecutar(operador, solicitud({ conceptoId: randomUUID() }))).rejects.toThrow(
      MovimientoInvalido,
    );
  });

  it('con la misma clave de idempotencia no se registra dos veces (doble toque)', async () => {
    const clave = randomUUID();

    const primero = await registrar.ejecutar(operador, solicitud({ claveDeIdempotencia: clave }));
    const segundo = await registrar.ejecutar(operador, solicitud({ claveDeIdempotencia: clave }));

    expect(segundo.id).toBe(primero.id);
    expect(movimientos.registros).toHaveLength(1);
  });
});

describe('RegistrarMovimiento: segunda persona y comprobante', () => {
  const retiro = (cambios: Partial<SolicitudDeMovimiento> = {}) =>
    solicitud({ tipo: 'retiro', conceptoId: null, monto: '20.00', ...cambios });

  const autorizacionDeRetiro = (id: string) =>
    autorizaciones.conceder({
      autorizacionId: id,
      accion: 'retiro',
      cajaId: CAJA,
      solicitadaPor: operador.usuarioId,
      monto: '20.00',
      hashDeOperacion: hashDeMovimiento({
        accion: 'retiro',
        cajaId: CAJA,
        turnoId,
        medioId: MEDIO,
        montoEnCentavos: 2000,
      }),
    });

  it('un retiro exige la autorización de otra persona desde el primer centavo', async () => {
    await expect(registrar.ejecutar(operador, retiro())).rejects.toThrow(AutorizacionRequerida);
  });

  it('con la autorización de esa operación el retiro se registra, y la autorización sirve una sola vez', async () => {
    const id = randomUUID();
    autorizacionDeRetiro(id);

    const movimiento = await registrar.ejecutar(operador, retiro({ autorizacionId: id }));

    expect(movimiento.tipo).toBe('retiro');
    await expect(registrar.ejecutar(operador, retiro({ autorizacionId: id }))).rejects.toThrow(AutorizacionInvalida);
  });

  it('una autorización de otro monto no sirve', async () => {
    const id = randomUUID();
    autorizacionDeRetiro(id);

    await expect(registrar.ejecutar(operador, retiro({ autorizacionId: id, monto: '21.00' }))).rejects.toThrow(
      AutorizacionInvalida,
    );
  });

  it('un gasto con el tope en cero exige comprobante y autorización; bajo el tope no pide nada', async () => {
    const gasto = (cambios: Partial<SolicitudDeMovimiento> = {}) =>
      solicitud({ tipo: 'gasto', conceptoId: 'gasto', monto: '30.00', ...cambios });

    await expect(registrar.ejecutar(operador, gasto())).rejects.toThrow(AutorizacionRequerida);
    await expect(registrar.ejecutar(operador, gasto({ autorizacionId: randomUUID() }))).rejects.toThrow(
      MovimientoSinComprobante,
    );

    controles.tope = 5000;
    expect((await registrar.ejecutar(operador, gasto())).tipo).toBe('gasto');
  });
});

describe('RegistrarMovimiento: compra de inventario (solo con control de existencias)', () => {
  const compra = (cambios: Partial<SolicitudDeMovimiento> = {}) =>
    solicitud({
      tipo: 'compra_de_inventario',
      conceptoId: null,
      monto: '30.00',
      fotoArchivoId: randomUUID(),
      compra: {
        bodegaId: randomUUID(),
        proveedorLibre: 'Doña Marta, mercado',
        renglones: [
          { articuloId: randomUUID(), cantidad: '2', costoTotal: '10.00' },
          { articuloId: randomUUID(), cantidad: '1', costoTotal: '20.00' },
        ],
      },
      ...cambios,
    });

  beforeEach(() => {
    controles.tope = 100_000;
  });

  it('sin control de existencias se rechaza antes de tocar nada', async () => {
    funciones.controla = false;

    await expect(registrar.ejecutar(operador, compra())).rejects.toThrow(RequiereInventarios);
    expect(movimientos.registros).toHaveLength(0);
    expect(compras.pedidas).toHaveLength(0);
  });

  it('con control de existencias pide la entrada a Inventarios y liga el documento', async () => {
    const movimiento = await registrar.ejecutar(operador, compra());

    expect(compras.pedidas).toHaveLength(1);
    expect(compras.pedidas[0]).toMatchObject({ proveedorLibre: 'Doña Marta, mercado', fecha: '2026-11-20' });
    expect(movimiento.documentoDeInventarioId).toEqual(expect.any(String));
  });

  it('los renglones deben sumar el monto del movimiento', async () => {
    await expect(registrar.ejecutar(operador, compra({ monto: '31.00' }))).rejects.toThrow(MovimientoInvalido);
    expect(compras.pedidas).toHaveLength(0);
  });

  it('pide el permiso de comprar', async () => {
    permisos = ['cuentas-por-cobrar.movimientos.gastar'];

    await expect(registrar.ejecutar(operador, compra())).rejects.toThrow(AccesoDenegado);
  });
});
