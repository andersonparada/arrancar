import { describe, expect, it } from 'vitest';
import { PERMISOS_DE_CUENTAS_POR_COBRAR } from '../permisos.js';
import { ACCIONES_AUTORIZABLES, ACCIONES_SOLICITABLES, REGLAS_DE_ACCION } from './acciones-autorizables.js';

describe('acciones autorizables', () => {
  it('todo lo que la tabla acepta ya se puede pedir', () => {
    const pendientes = ACCIONES_AUTORIZABLES.filter((accion) => !ACCIONES_SOLICITABLES.some((a) => a === accion));

    expect(pendientes).toEqual([]);
  });

  it('cada acción que se puede pedir tiene su regla', () => {
    expect(Object.keys(REGLAS_DE_ACCION).sort()).toEqual([...ACCIONES_SOLICITABLES].sort());
  });

  it('el permiso de cada regla existe en el catálogo del módulo', () => {
    const declarados = new Set(PERMISOS_DE_CUENTAS_POR_COBRAR.map((permiso) => permiso.clave));
    const exigidos = Object.values(REGLAS_DE_ACCION).flatMap((regla) => (regla.permiso ? [regla.permiso] : []));

    expect(exigidos.filter((permiso) => !declarados.has(permiso))).toEqual([]);
  });

  it('retrofechar a un año cerrado exige ventas.retrofechar (SEG-NC3)', () => {
    expect(REGLAS_DE_ACCION.retrofechar_a_anio_cerrado.permiso).toBe('cuentas-por-cobrar.ventas.retrofechar');
  });

  it('las anulaciones están marcadas y aceptar un turno, devolver un saldo directo o sacar un lote vencido nunca se autoaprueban', () => {
    const anulaciones = Object.entries(REGLAS_DE_ACCION).filter(([, regla]) => regla.esAnulacion);
    const soloOtra = Object.entries(REGLAS_DE_ACCION).filter(([, regla]) => regla.soloOtraPersona);

    expect(anulaciones.map(([accion]) => accion).sort()).toEqual([
      'anular_arqueo',
      'anular_cobro_directo',
      'anular_devolucion_de_venta',
      'anular_recibo',
      'anular_venta',
      'corregir_deposito',
      'devolver_otro_medio',
      'devolver_venta',
      'rebajar_venta',
    ]);
    expect(soloOtra.map(([accion]) => accion).sort()).toEqual([
      'aceptar_devolucion',
      'aceptar_turno',
      'cerrar_sin_factura',
      'devolver_con_aprobacion',
      'devolver_saldo_directo',
      'vender_lote_vencido',
    ]);
  });
});
