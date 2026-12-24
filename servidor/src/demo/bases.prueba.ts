import { describe, expect, it } from 'vitest';
import { BasesDeDemo, exigirSoloCuentasDeDemo } from './bases.js';
import { BarreraDeDemo, type BaseDeDemo } from './entorno.js';

/** Puerto 9: cualquier intento de conexión fallaría con otro error. */
const bases = new BasesDeDemo({
  urlDeAplicacion: 'postgres://arrancar_app:x@127.0.0.1:9/arrancar',
  urlDePropietario: 'postgres://arrancar:x@127.0.0.1:9/arrancar',
  contrasena: 'x'.repeat(12),
});

describe('las bases de la demo', () => {
  it('B3: ni borra ni copia otra base, y no llega a conectarse', async () => {
    const ajena = 'arrancar' as BaseDeDemo;
    await expect(bases.borrar(ajena)).rejects.toThrow(BarreraDeDemo);
    await expect(bases.retener(ajena)).rejects.toThrow(BarreraDeDemo);
  });

  it('B4: se niega si hay una cuenta que no es de la demo, y no dice cuál', () => {
    expect(() => exigirSoloCuentasDeDemo('arrancar_demo', ['Una'], ['Una', 'Otra'])).not.toThrow();
    expect(() => exigirSoloCuentasDeDemo('arrancar_demo', [], ['Una'])).not.toThrow();
    const ajena = () => exigirSoloCuentasDeDemo('arrancar_demo', ['Cliente real'], ['Una']);
    expect(ajena).toThrow(BarreraDeDemo);
    expect(ajena).not.toThrow(/Cliente real/);
  });
});
