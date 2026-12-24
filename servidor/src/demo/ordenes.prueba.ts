import { describe, expect, it } from 'vitest';
import { BasesDeDemo } from './bases.js';
import { NOMBRES_DE_CUENTAS_DE_DEMO } from './cuentas-datos.js';
import { BASE_DE_COPIA, BASE_DE_DEMO, type BaseDeDemo, type EntornoDeDemo } from './entorno.js';
import { borrar, cargar, comprobar, reponer, type Orden, type RecursosDeDemo } from './ordenes.js';
import { servir } from './servir.js';

/** Puerto 9: cualquier intento de conexión fallaría con otro error. */
const entorno: EntornoDeDemo = {
  urlDeAplicacion: 'postgres://arrancar_app:x@127.0.0.1:9/arrancar',
  urlDePropietario: 'postgres://arrancar:x@127.0.0.1:9/arrancar',
  contrasena: 'x'.repeat(12),
};
const orden: Orden = { entorno, avisar: () => undefined };

/** Las dos bases existen y cada una tiene las cuentas dadas; escribir solo deja constancia. */
class BasesDeMentira extends BasesDeDemo {
  constructor(
    cuentas: Partial<Record<BaseDeDemo, string[]>>,
    readonly escrituras: string[] = [],
  ) {
    super(entorno, async (url) => cuentas[new URL(url).pathname.slice(1) as BaseDeDemo] ?? []);
  }
  faltantes: BaseDeDemo[] = [];
  override existe = async (base: BaseDeDemo) => !this.faltantes.includes(base);
  override borrar = async (base: BaseDeDemo) => void this.escrituras.push(`borrar ${base}`);
  override recrear = async (base: BaseDeDemo) => void this.escrituras.push(`recrear ${base}`);
  override copiar = async (_origen: BaseDeDemo, destino: BaseDeDemo) => void this.escrituras.push(`copiar ${destino}`);
  override retener = async () => {
    this.escrituras.push('retener');
    return async () => undefined;
  };
}

function recursosDeMentira(cuentas: Partial<Record<BaseDeDemo, string[]>>) {
  const bases = new BasesDeMentira(cuentas);
  const recursos: RecursosDeDemo = {
    bases,
    prepararCarpeta: () => void bases.escrituras.push('preparar la carpeta'),
    borrarCarpeta: () => void bases.escrituras.push('borrar la carpeta'),
  };
  return { recursos, bases, escrituras: bases.escrituras };
}

/** El mensaje propio de B4: otra barrera que se dispare después no cuenta. */
const B4 = /cuentas que no son de la demo/;

const ORDENES = { cargar, comprobar, reponer, borrar };

describe('B4: con una cuenta ajena ninguna orden escribe', () => {
  describe.each([BASE_DE_DEMO, BASE_DE_COPIA])('en %s', (base) => {
    it.each(Object.entries(ORDENES))('%s se niega', async (_nombre, ejecutar) => {
      const { recursos, escrituras } = recursosDeMentira({ [base]: ['Cliente real'] });
      await expect(ejecutar(orden, recursos)).rejects.toThrow(B4);
      expect(escrituras).toEqual([]);
    });
  });

  it('servir se niega con ella en la base de trabajo, sin retenerla', async () => {
    const { bases, escrituras } = recursosDeMentira({ [BASE_DE_DEMO]: ['Cliente real'] });
    await expect(servir(orden, bases)).rejects.toThrow(B4);
    expect(escrituras).toEqual([]);
  });

  it('servir se niega si la carga quedó a medias (sin copia)', async () => {
    const { bases, escrituras } = recursosDeMentira({});
    bases.faltantes = [BASE_DE_COPIA];
    await expect(servir(orden, bases)).rejects.toThrow('quedó a medias');
    expect(escrituras).toEqual([]);
  });

  it('con solo las cuentas de la demo, borrar sí llega a las dos bases y a la carpeta', async () => {
    const { recursos, escrituras } = recursosDeMentira({ [BASE_DE_DEMO]: [...NOMBRES_DE_CUENTAS_DE_DEMO] });
    await borrar(orden, recursos);
    expect(escrituras).toEqual([`borrar ${BASE_DE_DEMO}`, `borrar ${BASE_DE_COPIA}`, 'borrar la carpeta']);
  });
});
