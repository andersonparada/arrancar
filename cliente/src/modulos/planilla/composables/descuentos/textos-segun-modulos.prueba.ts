import { describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import { ayudaDeLaFechaDeAnulacion } from '../planillas/ayuda-de-anulacion';
import { avisoAlAnularAbono } from './abono-de-descuento';
import { ayudaDeSubtipo } from './constancia-de-descuento';
import { avisoAlAnularReintegro } from './reintegro-de-descuento';
import { resumenDelCierre } from './resumen-del-cierre';

describe('lo que se nombra según lo que la empresa tiene activo', () => {
  it('la ayuda del préstamo solo manda al banco y a la cuenta contable si los lleva', () => {
    const sinNada = ayudaDeSubtipo('prestamo', { bancos: false, contabilidad: false });
    const conTodo = ayudaDeSubtipo('prestamo', { bancos: true, contabilidad: true });

    expect(sinNada).not.toMatch(/banco|cuenta de préstamos/);
    expect(conTodo).toContain('libro de bancos');
    expect(conTodo).toContain('cuenta de préstamos');
  });

  it('sin Contabilidad, anular por error no habla de partidas', () => {
    const deuda = { clase: 'deuda_con_el_patrono', subtipoDeDeuda: 'danos' } as Descuento;
    const lineas = (conContabilidad: boolean) =>
      resumenDelCierre(deuda, 'anular', { causa: 'registro_por_error', conContabilidad }).join(' ');

    expect(lineas(false)).not.toMatch(/contabilidad|partidas/);
    expect(lineas(true)).toContain('partidas');
  });

  it('las fechas y las anulaciones de abonos no mencionan lo apagado', () => {
    expect(ayudaDeLaFechaDeAnulacion(false)).not.toContain('período contable');
    expect(avisoAlAnularAbono(false)).not.toContain('banco');
    expect(avisoAlAnularReintegro('pagado', false, false)).not.toContain('banco');
  });
});
