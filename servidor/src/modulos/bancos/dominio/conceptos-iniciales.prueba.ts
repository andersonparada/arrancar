import { describe, expect, it } from 'vitest';
import { Concepto } from './concepto.js';
import { CONCEPTOS_INICIALES } from './conceptos-iniciales.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

describe('conceptos iniciales', () => {
  it('no repiten nombre ni clave de sistema', () => {
    const nombres = CONCEPTOS_INICIALES.map((c) => c.datos.nombre);
    const claves = CONCEPTOS_INICIALES.map((c) => c.claveDeSistema).filter(Boolean);

    expect(new Set(nombres).size).toBe(nombres.length);
    expect(new Set(claves).size).toBe(claves.length);
  });

  it('cumplen las reglas del dominio y nacen con "admite factura" apagado', () => {
    const empresaId = Identificador.nuevo<'Empresa'>();

    for (const { datos, claveDeSistema } of CONCEPTOS_INICIALES) {
      const concepto = claveDeSistema
        ? Concepto.crearDeSistema(empresaId, claveDeSistema, datos)
        : Concepto.crear(empresaId, datos);

      expect(concepto.instantanea().admiteFactura).toBe(false);
      expect(concepto.esDeSistema).toBe(claveDeSistema !== null);
    }
  });

  it('ya no hay concepto de sistema para el cheque caduco: el inverso hereda el del cheque (P1)', () => {
    const claves = CONCEPTOS_INICIALES.map((c) => c.claveDeSistema).filter(Boolean);

    expect(claves.sort()).toEqual([
      'adelanto_de_tarjeta_de_credito',
      'anticipo_de_salario',
      'anticipo_no_liquidado',
      'anticipo_por_liquidar',
      'anulacion_de_apertura',
      'cheque_rechazado',
      'cobro_a_cliente',
      'cobro_a_cliente_de_activo',
      'cobro_a_trabajador',
      'consumo_por_documentar',
      'deposito_de_efectivo_cobrado',
      'devolucion_a_cliente',
      'devolucion_de_anticipo',
      'devolucion_de_efectivo_para_pagos',
      'devolucion_de_efectivo_para_planilla',
      'devolucion_de_fondo_de_caja_chica',
      'efectivo_para_pagos',
      'efectivo_para_planilla',
      'faltante_de_efectivo',
      'faltante_de_efectivo_de_planilla',
      'fondo_de_caja_chica',
      'gasto_de_anticipo',
      'gasto_de_anticipo_de_activo',
      'pago_a_proveedor',
      'pago_a_proveedor_de_activo',
      'pago_de_cuotas_igss',
      'pago_de_isr_retenido',
      'pago_de_planilla',
      'pago_de_retencion_a_tercero',
      'pago_de_tarjeta_de_credito',
      'reintegro_a_trabajador',
      'reintegro_de_caja_chica',
      'reintegro_de_caja_chica_de_activo',
      'reintegro_de_proveedor',
      'reintegro_de_proveedor_de_activo',
      'saldo_inicial',
      'sin_clasificar',
      'transferencia',
    ]);
    expect(CONCEPTOS_INICIALES.map((c) => c.datos.nombre)).not.toContain('Cheque caduco');
  });

  it('«Cheque rechazado» va en el grupo «Cobros a clientes» (P8)', () => {
    const rechazado = CONCEPTOS_INICIALES.find((c) => c.datos.nombre === 'Cheque rechazado')!;

    expect(rechazado.datos).toMatchObject({ actividadDeFlujo: 'operacion', grupoDeFlujo: 'Cobros a clientes' });
  });

  it('trae los sugeridos de P5 y P8 con su actividad, y ninguno de préstamos a empleados', () => {
    const actividadDe = (nombre: string) => CONCEPTOS_INICIALES.find((c) => c.datos.nombre === nombre)?.datos;

    expect(actividadDe('Dividendos pagados')).toMatchObject({ actividadDeFlujo: 'financiamiento', aplicaA: 'debito' });
    expect(actividadDe('Retiro de socios')).toMatchObject({ actividadDeFlujo: 'financiamiento', aplicaA: 'debito' });
    expect(actividadDe('Fondo de caja chica')).toMatchObject({ actividadDeFlujo: 'ninguna' });
    expect(actividadDe('Venta de activo')).toMatchObject({ actividadDeFlujo: 'inversion', aplicaA: 'credito' });
    expect(actividadDe('Préstamo a empresa relacionada')).toMatchObject({ actividadDeFlujo: 'inversion' });
    for (const nombre of ['Anticipo a proveedores', 'Reintegro de caja chica', 'Préstamo de empresa relacionada']) {
      expect(actividadDe(nombre)).toBeDefined();
    }
    const nombres = CONCEPTOS_INICIALES.map((c) => c.datos.nombre);
    expect(nombres).not.toContain('Planilla');
    expect(nombres).not.toContain('IGSS, IRTRA e INTECAP');
    expect(CONCEPTOS_INICIALES.some((c) => /empleado/i.test(c.datos.nombre))).toBe(false);
  });

  it('las retenciones de planilla y su faltante tienen el grupo del flujo que dictaminó el contador (§22.12)', () => {
    const grupoDe = (clave: string) => CONCEPTOS_INICIALES.find((c) => c.claveDeSistema === clave)?.datos.grupoDeFlujo;
    expect(grupoDe('pago_de_isr_retenido')).toBe('Retenciones de planilla pagadas');
    expect(grupoDe('pago_de_retencion_a_tercero')).toBe('Retenciones de planilla pagadas');
    expect(grupoDe('faltante_de_efectivo_de_planilla')).toBe(grupoDe('faltante_de_efectivo'));
  });
});
