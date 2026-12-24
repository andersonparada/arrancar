import { describe, expect, it } from 'vitest';
import { RegistroModulos } from '../core/modulos-sistema/registro-modulos.js';
import { definicionesModulos } from '../indice.js';
import { configuracionDeCuentasPorPagar } from './configuracion.js';
import { moduloCuentasPorPagar } from './modulo.js';

describe('módulo de Cuentas por pagar', () => {
  it('depende de Libro de compras y de Bancos, y el registro de módulos lo acepta', () => {
    expect(moduloCuentasPorPagar.dependeDe).toEqual(['libro-de-compras', 'bancos']);
    expect(() => new RegistroModulos(definicionesModulos)).not.toThrow();
  });

  it('declara un permiso por acción, sin crear ni gestionar, con el de autorizar lo propio', () => {
    const claves = moduloCuentasPorPagar.permisos.map((permiso) => permiso.clave);

    expect(claves).toEqual([
      'cuentas-por-pagar.documentos.ver',
      'cuentas-por-pagar.documentos.registrar',
      'cuentas-por-pagar.documentos.autorizar',
      'cuentas-por-pagar.documentos.autorizar-propios',
      'cuentas-por-pagar.documentos.anular',
      'cuentas-por-pagar.documentos.eliminar',
      'cuentas-por-pagar.documentos.aplicar-notas',
      'cuentas-por-pagar.ajustes.crear',
      'cuentas-por-pagar.ajustes.anular',
      'cuentas-por-pagar.saldos-iniciales.ver',
      'cuentas-por-pagar.saldos-iniciales.crear',
      'cuentas-por-pagar.saldos-iniciales.editar',
      'cuentas-por-pagar.saldos-iniciales.eliminar',
      'cuentas-por-pagar.saldos-iniciales.importar',
      'cuentas-por-pagar.saldos-iniciales.exportar',
      'cuentas-por-pagar.contrasenas.ver',
      'cuentas-por-pagar.contrasenas.crear',
      'cuentas-por-pagar.contrasenas.editar',
      'cuentas-por-pagar.contrasenas.anular',
      'cuentas-por-pagar.pagos.ver',
      'cuentas-por-pagar.pagos.emitir',
      'cuentas-por-pagar.pagos.pagar-con-tarjeta',
      'cuentas-por-pagar.reportes-de-saldos.ver',
      'cuentas-por-pagar.reportes-de-saldos.exportar',
      'cuentas-por-pagar.pagos.enviar-aviso',
      'cuentas-por-pagar.avisos-de-pago.configurar',
      'cuentas-por-pagar.pagos.reaplicar',
      'cuentas-por-pagar.pagos.anular',
      'cuentas-por-pagar.pagos.ligar-notas-de-debito',
      'cuentas-por-pagar.pagos.ligar-cheques-de-apertura',
      'cuentas-por-pagar.pagos.desligar-cheques-de-apertura',
      'cuentas-por-pagar.cheques-de-apertura-anulados.ver',
      'cuentas-por-pagar.cheques-de-apertura-anulados.decidir',
      'cuentas-por-pagar.pagos.aplicar-a-apertura',
      'cuentas-por-pagar.retiros.ver',
      'cuentas-por-pagar.retiros.crear',
      'cuentas-por-pagar.retiros.liquidar',
      'cuentas-por-pagar.retiros.anular',
      'cuentas-por-pagar.reportes-de-pagos.ver',
      'cuentas-por-pagar.reportes-de-pagos.exportar',
      'cuentas-por-pagar.reportes-de-control.ver',
      'cuentas-por-pagar.reportes-de-control.exportar',
      'cuentas-por-pagar.pagos.pagar-en-efectivo',
      'cuentas-por-pagar.pagos.efectivo-sin-bancarizar',
      'cuentas-por-pagar.reintegros.crear',
      'cuentas-por-pagar.reintegros.anular',
      'cuentas-por-pagar.condiciones.importar',
      'cuentas-por-pagar.condiciones.exportar',
    ]);
  });

  it('el plazo por omisión es de un mes, solo de instalación y empresa, y acepta de 0 a 12', () => {
    const [meses] = configuracionDeCuentasPorPagar;

    expect(meses?.clave).toBe('cuentas-por-pagar.vencimientos.meses_por_omision');
    expect(meses?.predeterminado).toBe(1);
    expect(meses?.niveles).toEqual(['instalacion', 'empresa']);
    expect(meses?.publica).toBe(false);
    expect([0, 1, 12].map((v) => meses?.esquema.safeParse(v).success)).toEqual([true, true, true]);
    expect([-1, 13, 1.5].map((v) => meses?.esquema.safeParse(v).success)).toEqual([false, false, false]);
  });

  it('los topes de diferencias son auditados y solo de la empresa; la tarjeta en quetzales, auditada (SOP-1b)', () => {
    const auditadas = (moduloCuentasPorPagar.configuracion ?? []).filter((c) => c.auditada);
    const niveles = Object.fromEntries(auditadas.map((c) => [c.clave, c.niveles]));

    expect(niveles).toMatchObject({
      'cuentas-por-pagar.ajustes.tope_diferencia_menor': ['empresa'],
      'cuentas-por-pagar.pagos.tope_diferencia': ['empresa'],
      'cuentas-por-pagar.diferencias.comparar_tope_en': ['empresa'],
      'cuentas-por-pagar.pagos.tarjeta_en_quetzales_con_deuda_extranjera': ['instalacion', 'empresa'],
    });
  });

  it('el tope de «Diferencia menor» es de Q25, solo de la empresa, y acepta cero', () => {
    const tope = configuracionDeCuentasPorPagar.find(
      ({ clave }) => clave === 'cuentas-por-pagar.ajustes.tope_diferencia_menor',
    );

    expect(tope?.predeterminado).toBe(25);
    expect(tope?.niveles).toEqual(['empresa']);
    expect([0, 25, 100.5].map((v) => tope?.esquema.safeParse(v).success)).toEqual([true, true, true]);
    expect([-1, 10.005].map((v) => tope?.esquema.safeParse(v).success)).toEqual([false, false]);
  });
});
