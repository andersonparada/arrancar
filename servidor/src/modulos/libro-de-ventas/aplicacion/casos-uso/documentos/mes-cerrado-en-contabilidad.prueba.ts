import { beforeEach, describe, expect, it } from 'vitest';
import { avisoDeMesCerrado } from '../../../dominio/mes-cerrado.js';
import { armarEscenarioDeVentas, solicitudDeVenta } from '../../../pruebas/escenario-de-ventas.soporte.js';

let escenario: ReturnType<typeof armarEscenarioDeVentas>;

beforeEach(() => {
  escenario = armarEscenarioDeVentas();
});

const registrar = (fechaEmision: string) =>
  escenario.registrar.ejecutar(escenario.operador, solicitudDeVenta({ fechaEmision }));

describe('registrar con el mes cerrado en Contabilidad', () => {
  it('no se impide y queda anotado dónde fue a dar la partida', async () => {
    escenario.periodosContables.abiertoDesde = '2026-07-01';

    const { documento } = await registrar('2026-06-10');

    expect(escenario.repositorio.partidas.get(documento.id)).toBe('2026-07-01');
  });

  it('con el mes abierto no se anota nada', async () => {
    const { documento } = await registrar('2026-06-10');

    expect(escenario.repositorio.partidas.has(documento.id)).toBe(false);
  });
});

describe('el aviso del mes cerrado', () => {
  const mes = { fechaEmision: '2026-12-20', partidaEn: '2027-01-01' };

  it('en el régimen general con ISR nombra el IVA y el ISR', () => {
    const aviso = avisoDeMesCerrado({ ...mes, regimenIva: 'general', regimenIsr: 'opcional_simplificado' });

    expect(aviso).toBe(
      'Diciembre de 2026 ya está cerrado en Contabilidad. Esta factura entra al Libro de ventas de diciembre y cambia ' +
        'el IVA y el ISR de ese mes; su partida queda en enero. Avise a su contador antes de declarar.',
    );
  });

  it('a un pequeño contribuyente no le nombra el ISR', () => {
    const aviso = avisoDeMesCerrado({ ...mes, regimenIva: 'pequeno_contribuyente', regimenIsr: null });

    expect(aviso).toContain('cambia el IVA de ese mes');
    expect(aviso).not.toContain('ISR');
  });

  it('a la exenta de IVA le nombra solo el ISR', () => {
    const aviso = avisoDeMesCerrado({ ...mes, regimenIva: 'no_afiliado', regimenIsr: 'utilidades' });

    expect(aviso).toContain('cambia el ISR de ese mes');
    expect(aviso).not.toContain('IVA');
  });

  it('sin IVA ni ISR no nombra impuestos', () => {
    const aviso = avisoDeMesCerrado({ ...mes, regimenIva: 'no_afiliado', regimenIsr: 'exento' });

    expect(aviso).toContain('Libro de ventas de diciembre; su partida queda en enero. Avise a su contador.');
  });
});
