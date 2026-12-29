import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CuentaConMovimientos, CuentaConRubroFijo } from '../../../dominio/errores.js';
import { InicioContable } from '../../../dominio/inicio.js';
import { CuentasEnMemoria } from '../../../pruebas/dobles-de-cuentas.js';
import { IniciosEnMemoria } from '../../../pruebas/dobles-de-inicio.js';
import type { SolicitudDeCuenta } from '../../dto/cuenta.dto.js';
import { ActualizarCuenta } from './actualizar-cuenta.js';
import { CrearCuenta } from './crear-cuenta.js';

const operador = operadorDePrueba();

const caja = (cambios: Partial<SolicitudDeCuenta> = {}): SolicitudDeCuenta => ({
  codigo: '1',
  nombre: 'Caja',
  esDeDetalle: true,
  naturaleza: 'deudora',
  tipo: 'balance',
  rubro: 'efectivo',
  corriente: false,
  claseDeFlujo: 'efectivo',
  esMonetaria: false,
  pideTercero: false,
  pideCentroDeCosto: false,
  esDeControl: false,
  tratamientoFiscal: 'no_aplica',
  activo: true,
  ...cambios,
});

let registros: CuentasEnMemoria;
let crear: CrearCuenta;
let actualizar: ActualizarCuenta;
let auditoria: AuditoriaEnMemoria;

beforeEach(async () => {
  registros = new CuentasEnMemoria();
  auditoria = new AuditoriaEnMemoria();
  const inicios = new IniciosEnMemoria();
  await inicios.agregar(
    InicioContable.crear(Identificador.desde(operador.empresaId), {
      fecha: '2026-01-01',
      caso: 'desde_la_carga',
      mascara: '9.9.99.99',
      plantilla: null,
      firmaRepresentante: null,
      firmaContador: null,
      registroDelContador: null,
    }),
  );
  const dependencias = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: registros,
    consultas: registros,
    inicios,
    auditoria,
  };
  crear = new CrearCuenta(dependencias);
  actualizar = new ActualizarCuenta(dependencias);
});

describe('cuentas con líneas o saldo', () => {
  it('con líneas no deja de ser de detalle, no cambia de tipo ni de naturaleza', async () => {
    const creada = await crear.ejecutar(operador, caja());
    registros.conLineas.add(creada.id);
    const cambios = [
      { esDeDetalle: false, rubro: null },
      { tipo: 'resultados' as const },
      { naturaleza: 'acreedora' as const },
    ];

    for (const cambio of cambios) {
      await expect(actualizar.ejecutar(operador, { cuentaId: creada.id, solicitud: caja(cambio) })).rejects.toThrow(
        CuentaConMovimientos,
      );
    }
  });

  it('con líneas sigue aceptando cambios que no tocan lo contable', async () => {
    const creada = await crear.ejecutar(operador, caja());
    registros.conLineas.add(creada.id);

    const cambiada = await actualizar.ejecutar(operador, {
      cuentaId: creada.id,
      solicitud: caja({ nombre: 'Caja chica' }),
    });

    expect(cambiada.nombre).toBe('Caja chica');
  });

  it('con saldo no se inactiva; con saldo cero sí', async () => {
    const creada = await crear.ejecutar(operador, caja());
    registros.conSaldo.add(creada.id);
    const inactivar = () => actualizar.ejecutar(operador, { cuentaId: creada.id, solicitud: caja({ activo: false }) });

    await expect(inactivar()).rejects.toThrow(CuentaConMovimientos);
    registros.conSaldo.delete(creada.id);

    expect((await inactivar()).activo).toBe(false);
  });
});

describe('el rubro de una cuenta', () => {
  const aOtrosActivos = (id: string) =>
    actualizar.ejecutar(operador, { cuentaId: id, solicitud: caja({ rubro: 'otros_activos' }) });

  it('no cambia si un rol enlazado pide su rubro', async () => {
    const creada = await crear.ejecutar(operador, caja());
    registros.roles.set(creada.id, [{ rol: 'reserva_legal', llave: null }]);

    await expect(aOtrosActivos(creada.id)).rejects.toThrow(CuentaConRubroFijo);
  });

  it('no cambia con partidas en un mes cerrado', async () => {
    const creada = await crear.ejecutar(operador, caja());
    registros.conLineasCerradas.add(creada.id);

    await expect(aOtrosActivos(creada.id)).rejects.toThrow(CuentaConRubroFijo);
  });

  it('en los demás casos cambia y queda en la auditoría como estaba', async () => {
    const creada = await crear.ejecutar(operador, caja());
    registros.conLineas.add(creada.id);
    registros.roles.set(creada.id, [{ rol: 'isr_por_pagar', llave: null }]);

    expect((await aOtrosActivos(creada.id)).rubro).toBe('otros_activos');
    expect(auditoria.entradas).toMatchObject([{ accion: 'corregir', anterior: { rubro: 'efectivo' } }]);
  });
});
