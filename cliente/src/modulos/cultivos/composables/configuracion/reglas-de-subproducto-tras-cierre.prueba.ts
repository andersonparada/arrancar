import { describe, expect, it } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { CuentaParaConfigurar } from '../../servicios/cuentas-para-configurar.api';
import {
  avisoDeSubproductosContradictorios,
  ayudaDeSubproductoTrasCierre,
  cuentasParaOtrosIngresos,
  motivoDelFalloDeLasCuentas,
  opcionesDeSubproductoTrasCierre,
  textoDeLaOpcionHeredada,
  TEXTO_DEL_FALLO_DE_LAS_CUENTAS,
} from './reglas-de-subproducto-tras-cierre';

const cuenta = (cambios: Partial<CuentaParaConfigurar>): CuentaParaConfigurar => ({
  id: 'c1',
  codigo: '4.1',
  nombre: 'Otros ingresos',
  esDeDetalle: true,
  naturaleza: 'acreedora',
  tipo: 'resultados',
  activo: true,
  ...cambios,
});

describe('configuración del subproducto con el ciclo cerrado', () => {
  it('«otros ingresos» no se puede elegir sin cuenta', () => {
    const sin = opcionesDeSubproductoTrasCierre(false).find((o) => o.valor === 'otros_ingresos');
    const con = opcionesDeSubproductoTrasCierre(true).find((o) => o.valor === 'otros_ingresos');
    expect(sin?.deshabilitada).toBe(true);
    expect(sin?.texto).toMatch(/falta la cuenta/);
    expect(con?.deshabilitada).toBe(false);
  });

  it('la advertencia del 31 de diciembre sale solo con «otros ingresos» y no cita artículos de ley', () => {
    const ayuda = ayudaDeSubproductoTrasCierre('otros_ingresos');
    expect(ayuda).toMatch(/31 de diciembre/);
    expect(ayuda).not.toMatch(/artículo/i);
    expect(ayudaDeSubproductoTrasCierre('rechazar')).not.toMatch(/31 de diciembre/);
  });

  it('avisa, sin bloquear, si los sueltos se rechazan y los de ciclo cerrado se aceptan', () => {
    expect(avisoDeSubproductosContradictorios('rechazar', 'costo_cero')).toMatch(/Revise/);
    expect(avisoDeSubproductosContradictorios('rechazar', 'rechazar')).toBe('');
    expect(avisoDeSubproductosContradictorios('valor_neto_con_tope', 'otros_ingresos')).toBe('');
  });

  it('solo ofrece cuentas de resultados, de detalle, activas y acreedoras, por nombre', () => {
    const cuentas = [
      cuenta({ id: 'z', nombre: 'Zeta' }),
      cuenta({ id: 'a', nombre: 'Alfa' }),
      cuenta({ id: 'g', esDeDetalle: false }),
      cuenta({ id: 'i', activo: false }),
      cuenta({ id: 'b', tipo: 'balance' }),
      cuenta({ id: 'd', naturaleza: 'deudora' }),
    ];
    expect(cuentasParaOtrosIngresos(cuentas).map((o) => o.valor)).toEqual(['a', 'z']);
  });
});

describe('por qué no se pueden leer las cuentas', () => {
  const rechazo = (estado: number, mensaje: string) => new ErrorApi(estado, { codigo: 'x', mensaje });

  it('distingue el permiso, Contabilidad apagada y la red, cada uno con su mensaje', () => {
    const sinPermiso = motivoDelFalloDeLasCuentas(rechazo(403, 'No tiene permiso para esta acción.'));
    const apagada = motivoDelFalloDeLasCuentas(rechazo(403, 'El módulo Contabilidad no está activo para esta cuenta.'));
    const red = motivoDelFalloDeLasCuentas(rechazo(0, 'Sin conexión.'));

    expect([sinPermiso, apagada, red]).toEqual(['sin_permiso', 'contabilidad_apagada', 'red']);
    expect(new Set(Object.values(TEXTO_DEL_FALLO_DE_LAS_CUENTAS)).size).toBe(3);
    expect(motivoDelFalloDeLasCuentas(new Error('boom'))).toBe('red');
  });
});

describe('la opción heredada', () => {
  it('muestra el texto de la opción y no su clave interna', () => {
    expect(textoDeLaOpcionHeredada('costo_cero', true)).toBe('Heredado: Recibir a costo cero');
    expect(textoDeLaOpcionHeredada('otros_ingresos', true)).toBe('Heredado: Recibir como otros ingresos');
  });
});
