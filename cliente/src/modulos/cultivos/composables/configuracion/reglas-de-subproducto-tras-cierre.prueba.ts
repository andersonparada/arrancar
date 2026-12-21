import { describe, expect, it } from 'vitest';
import type { CuentaParaConfigurar } from '../../servicios/cuentas-para-configurar.api';
import {
  avisoDeSubproductosContradictorios,
  ayudaDeSubproductoTrasCierre,
  cuentasParaOtrosIngresos,
  opcionesDeSubproductoTrasCierre,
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
