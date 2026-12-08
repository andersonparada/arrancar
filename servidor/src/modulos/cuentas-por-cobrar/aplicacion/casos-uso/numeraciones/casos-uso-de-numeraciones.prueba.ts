import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { PrefijoInvalido } from '../../../dominio/numeracion-de-control.js';
import { TituloNoPermitido } from '../../../dominio/titulo-permitido.js';
import {
  CajaNoEncontrada,
  NumeracionActivaRepetida,
  NumeracionDeFormaFormal,
  PrefijoRepetido,
} from '../../errores-de-numeracion.js';
import { CAJA_A, CAJA_B, armarNumeraciones, cajeroDeA, dueno, nueva } from './escenario-de-numeraciones.soporte.js';

let { casos, cajas, auditoria } = armarNumeraciones();

beforeEach(() => {
  ({ casos, cajas, auditoria } = armarNumeraciones());
});

describe('crear una numeración', () => {
  it('guarda el prefijo en mayúsculas, muestra cómo se imprimirá y queda en la auditoría', async () => {
    const creada = await casos.crear.ejecutar(dueno, nueva());

    expect(creada).toMatchObject({ prefijo: 'CV', activa: true, proximoNumero: 1, vistaPrevia: 'CV-000001' });
    expect(auditoria.acciones()).toEqual(['cuentas-por-cobrar.numeraciones:configurar']);
  });

  it('rechaza un prefijo de una letra, con guion o de más de seis', async () => {
    for (const prefijo of ['A', 'C-V', 'ABCDEFG', 'C V']) {
      await expect(casos.crear.ejecutar(dueno, nueva({ prefijo }))).rejects.toThrow(PrefijoInvalido);
    }
  });

  it('rechaza un prefijo que parece de un documento tributario', async () => {
    await expect(casos.crear.ejecutar(dueno, nueva({ prefijo: 'FACT' }))).rejects.toThrow(TituloNoPermitido);
    await expect(casos.crear.ejecutar(dueno, nueva({ prefijo: 'RECIBO' }))).rejects.toThrow(TituloNoPermitido);
  });

  it('el prefijo no se repite entre numeraciones, activas o no, de ningún documento', async () => {
    const primera = await casos.crear.ejecutar(dueno, nueva());
    await casos.actualizar.ejecutar(dueno, {
      numeracionId: primera.id,
      solicitud: { nombre: primera.nombre, prefijo: 'CV', cajaId: null, activa: false },
    });

    const repetida = casos.crear.ejecutar(dueno, nueva({ nombre: 'Otra', documento: 'recibo_de_pago', formaId: null }));

    await expect(repetida).rejects.toThrow(PrefijoRepetido);
  });

  it('solo una activa por documento, forma y caja', async () => {
    await casos.crear.ejecutar(dueno, nueva());

    const segunda = casos.crear.ejecutar(dueno, nueva({ nombre: 'Otra', prefijo: 'NV' }));

    await expect(segunda).rejects.toThrow(NumeracionActivaRepetida);
  });

  it('la general de una forma y una por caja conviven', async () => {
    await casos.crear.ejecutar(dueno, nueva());

    const deCaja = await casos.crear.ejecutar(dueno, nueva({ nombre: 'Caja A', prefijo: 'CA', cajaId: CAJA_A }));

    expect(deCaja.cajaId).toBe(CAJA_A);
  });

  it('un recibo no lleva forma y una venta la lleva siempre', async () => {
    await expect(casos.crear.ejecutar(dueno, nueva({ formaId: null }))).rejects.toThrow('Solo la numeración de ventas');
    await expect(casos.crear.ejecutar(dueno, nueva({ documento: 'recibo_de_cobro', prefijo: 'RC' }))).rejects.toThrow(
      'Solo la numeración de ventas',
    );
  });

  it('una forma formal no se numera: la numera el certificador', async () => {
    const formal = randomUUID();
    cajas.formas.set(formal, 'formal');

    await expect(casos.crear.ejecutar(dueno, nueva({ formaId: formal }))).rejects.toThrow(NumeracionDeFormaFormal);
    await expect(casos.crear.ejecutar(dueno, nueva({ formaId: randomUUID() }))).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('alcance de caja en cada acción', () => {
  it('una numeración de caja pide acceso a esa caja, y una general, ver todas', async () => {
    await expect(casos.crear.ejecutar(cajeroDeA, nueva({ cajaId: CAJA_A }))).resolves.toBeDefined();

    await expect(
      casos.crear.ejecutar(cajeroDeA, nueva({ nombre: 'B', prefijo: 'BB', cajaId: CAJA_B })),
    ).rejects.toThrow(CajaNoEncontrada);
    await expect(casos.crear.ejecutar(cajeroDeA, nueva({ nombre: 'G', prefijo: 'GG' }))).rejects.toThrow(
      AccesoDenegado,
    );
    await expect(
      casos.crear.ejecutar(dueno, nueva({ nombre: 'X', prefijo: 'XX', cajaId: randomUUID() })),
    ).rejects.toThrow(CajaNoEncontrada);
  });

  it('quien no ve la caja B no puede cambiarla, inactivarla, fijarle el inicio ni eliminarla', async () => {
    const deB = await casos.crear.ejecutar(dueno, nueva({ cajaId: CAJA_B, prefijo: 'BB' }));
    const cambio = { nombre: 'Otro', prefijo: 'ZZ', cajaId: CAJA_B, activa: true };

    await expect(casos.actualizar.ejecutar(cajeroDeA, { numeracionId: deB.id, solicitud: cambio })).rejects.toThrow(
      CajaNoEncontrada,
    );
    await expect(casos.fijar.ejecutar(cajeroDeA, { numeracionId: deB.id, numero: 50 })).rejects.toThrow(
      CajaNoEncontrada,
    );
    await expect(casos.eliminar.ejecutar(cajeroDeA, deB.id)).rejects.toThrow(CajaNoEncontrada);
    await expect(
      casos.reemplazar.ejecutar(cajeroDeA, { numeracionId: deB.id, prefijo: 'QQ', nombre: 'Q' }),
    ).rejects.toThrow(CajaNoEncontrada);
  });

  it('el próximo número de una caja ajena sale vacío; el de la general y el de la propia, no', async () => {
    await casos.crear.ejecutar(dueno, nueva());
    await casos.crear.ejecutar(dueno, nueva({ nombre: 'A', prefijo: 'AA', cajaId: CAJA_A }));
    await casos.crear.ejecutar(dueno, nueva({ nombre: 'B', prefijo: 'BB', cajaId: CAJA_B }));

    const vistas = await casos.listar.ejecutar(cajeroDeA);

    expect(vistas.map((n) => [n.prefijo, n.vistaPrevia])).toEqual([
      ['AA', 'AA-000001'],
      ['BB', null],
      ['CV', 'CV-000001'],
    ]);
  });
});
