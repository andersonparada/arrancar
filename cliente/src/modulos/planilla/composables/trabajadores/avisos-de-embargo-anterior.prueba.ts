import { describe, expect, it } from 'vitest';
import { textoDeAviso } from './opciones-de-trabajador';

describe('avisos de un embargo de una relación anterior', () => {
  it('el vigente dice que se retiene también y que no se registre otra vez', () => {
    const texto = textoDeAviso('embargo_vigente_de_una_relacion_anterior');

    expect(texto).toContain('se retiene también en esta relación');
    expect(texto).toContain('No lo registre otra vez');
    expect(texto).not.toContain('regístrelo otra vez');
  });

  it('el terminado con saldo pide confirmar con el juzgado y registrarlo otra vez si sigue', () => {
    const texto = textoDeAviso('embargo_terminado_con_saldo_de_una_relacion_anterior');

    expect(texto).toContain('Confirme con el juzgado');
    expect(texto).toContain('regístrelo otra vez');
  });
});
