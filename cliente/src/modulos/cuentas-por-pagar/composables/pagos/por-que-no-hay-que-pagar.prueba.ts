import { describe, expect, it } from 'vitest';
import { motivosSinPagos, nadaEsperaPago } from './por-que-no-hay-que-pagar';

const NADA = { porCompletar: 0, porAutorizar: 0, sinContrasena: 0 };

describe('por qué no hay a quién pagar', () => {
  it('dice cuántos documentos esperan en cada paso y a dónde ir', () => {
    const motivos = motivosSinPagos({ porCompletar: 1, porAutorizar: 2, sinContrasena: 1 }, () => true);

    expect(motivos.map(({ texto }) => texto)).toEqual([
      'Hay 1 documento por completar.',
      'Hay 2 documentos por autorizar.',
      'Hay 1 documento autorizado sin contraseña.',
    ]);
    expect(motivos.map(({ enlace }) => enlace?.texto)).toEqual([
      'Ir a la Bandeja',
      'Ir a Documentos',
      'Crear contraseña',
    ]);
  });

  it('sin el permiso del paso lo dice sin ofrecer el enlace', () => {
    const [motivo] = motivosSinPagos({ ...NADA, porCompletar: 1 }, () => false);

    expect(motivo).toEqual({ texto: 'Hay 1 documento por completar.', enlace: null });
  });

  it('a quien no puede autorizar le dice a quién pedírselo', () => {
    const [motivo] = motivosSinPagos({ ...NADA, porAutorizar: 1 }, () => false);

    expect(motivo).toEqual({
      texto: 'Hay 1 documento por autorizar. Pídale a quien autoriza las compras que entre con su usuario.',
      enlace: null,
    });
  });

  it('sin nada detenido no inventa motivos', () => {
    expect(motivosSinPagos(NADA, () => true)).toEqual([]);
  });

  it('con los tres conteos en cero dice que nada espera pago, pero no antes de traerlos', () => {
    const motivos = motivosSinPagos(NADA, () => true);

    expect(nadaEsperaPago({ traido: true, motivos })).toBe(true);
    expect(nadaEsperaPago({ traido: false, motivos })).toBe(false);
  });
});
