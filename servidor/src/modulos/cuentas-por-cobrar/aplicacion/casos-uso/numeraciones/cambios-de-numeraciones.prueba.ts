import { beforeEach, describe, expect, it } from 'vitest';
import { NumeracionUsada } from '../../../dominio/numeracion-de-control.js';
import { NumeroInicialNoPermitido, PrefijoRepetido, NumeracionActivaRepetida } from '../../errores-de-numeracion.js';
import { CAJA_A, FORMA, armarNumeraciones, dueno, nueva } from './escenario-de-numeraciones.soporte.js';

let { casos, registros, auditoria } = armarNumeraciones();

beforeEach(() => {
  ({ casos, registros, auditoria } = armarNumeraciones());
});

describe('con documentos', () => {
  it('solo cambian el nombre y si está activa; el prefijo y la caja piden reemplazar', async () => {
    const creada = await casos.crear.ejecutar(dueno, nueva());
    registros.conDocumentos.add(creada.id);

    const soloNombre = await casos.actualizar.ejecutar(dueno, {
      numeracionId: creada.id,
      solicitud: { nombre: 'Mostrador', prefijo: 'CV', cajaId: null, activa: true },
    });
    const otroPrefijo = casos.actualizar.ejecutar(dueno, {
      numeracionId: creada.id,
      solicitud: { nombre: 'Mostrador', prefijo: 'NV', cajaId: null, activa: true },
    });
    const otraCaja = casos.actualizar.ejecutar(dueno, {
      numeracionId: creada.id,
      solicitud: { nombre: 'Mostrador', prefijo: 'CV', cajaId: CAJA_A, activa: true },
    });

    expect(soloNombre.nombre).toBe('Mostrador');
    await expect(otroPrefijo).rejects.toThrow(NumeracionUsada);
    await expect(otraCaja).rejects.toThrow(NumeracionUsada);
  });

  it('no se elimina ni se le fija el número inicial', async () => {
    const creada = await casos.crear.ejecutar(dueno, nueva());
    registros.conDocumentos.add(creada.id);

    await expect(casos.eliminar.ejecutar(dueno, creada.id)).rejects.toThrow(NumeracionUsada);
    await expect(casos.fijar.ejecutar(dueno, { numeracionId: creada.id, numero: 10 })).rejects.toThrow(NumeracionUsada);
  });

  it('reemplazar inactiva la vieja y crea la nueva, las dos en la auditoría', async () => {
    const vieja = await casos.crear.ejecutar(dueno, nueva());
    registros.conDocumentos.add(vieja.id);
    auditoria.entradas.length = 0;

    const nuevaNumeracion = await casos.reemplazar.ejecutar(dueno, {
      numeracionId: vieja.id,
      prefijo: 'nv',
      nombre: 'Nueva',
    });

    const lista = await casos.listar.ejecutar(dueno);
    expect(nuevaNumeracion).toMatchObject({ prefijo: 'NV', activa: true, vistaPrevia: 'NV-000001', formaId: FORMA });
    expect(lista.find((n) => n.id === vieja.id)?.activa).toBe(false);
    expect(auditoria.acciones()).toEqual([
      'cuentas-por-cobrar.numeraciones:configurar',
      'cuentas-por-cobrar.numeraciones:configurar',
    ]);
    expect(auditoria.entradas[1]!.anterior).toMatchObject({ reemplazaA: vieja.id });
  });

  it('reemplazar con el mismo prefijo se rechaza', async () => {
    const vieja = await casos.crear.ejecutar(dueno, nueva());

    await expect(
      casos.reemplazar.ejecutar(dueno, { numeracionId: vieja.id, prefijo: 'CV', nombre: 'Otra' }),
    ).rejects.toThrow(PrefijoRepetido);
  });
});

describe('inactivar, reactivar y eliminar', () => {
  it('inactivar y reactivar quedan en la auditoría, y reactivar choca con otra activa', async () => {
    const primera = await casos.crear.ejecutar(dueno, nueva());
    const cambio = (activa: boolean) => ({ nombre: primera.nombre, prefijo: 'CV', cajaId: null, activa });
    await casos.actualizar.ejecutar(dueno, { numeracionId: primera.id, solicitud: cambio(false) });
    const segunda = await casos.crear.ejecutar(dueno, nueva({ nombre: 'Segunda', prefijo: 'NV' }));

    const reactivar = casos.actualizar.ejecutar(dueno, { numeracionId: primera.id, solicitud: cambio(true) });

    await expect(reactivar).rejects.toThrow(NumeracionActivaRepetida);
    expect(segunda.activa).toBe(true);
    expect(auditoria.acciones()).toContain('cuentas-por-cobrar.numeraciones:inactivar');
  });

  it('elimina una sin documentos y deja su prefijo libre', async () => {
    const creada = await casos.crear.ejecutar(dueno, nueva());

    await casos.eliminar.ejecutar(dueno, creada.id);
    const otra = await casos.crear.ejecutar(dueno, nueva({ nombre: 'Otra' }));

    expect(otra.prefijo).toBe('CV');
    expect(auditoria.acciones()).toContain('cuentas-por-cobrar.numeraciones:eliminar');
  });
});

describe('número inicial', () => {
  it('sigue un talonario: fija con qué número sigue y lo audita con el antes y el después', async () => {
    const creada = await casos.crear.ejecutar(dueno, nueva());

    const fijada = await casos.fijar.ejecutar(dueno, { numeracionId: creada.id, numero: 350 });

    expect(fijada).toMatchObject({ proximoNumero: 350, vistaPrevia: 'CV-000350' });
    expect(auditoria.entradas.at(-1)).toMatchObject({
      accion: 'ajustar',
      anterior: { proximoAntes: 1, proximoDespues: 350 },
    });
  });

  it('solo sube y está entre 1 y 9 999 999', async () => {
    const creada = await casos.crear.ejecutar(dueno, nueva());
    await casos.fijar.ejecutar(dueno, { numeracionId: creada.id, numero: 350 });

    for (const numero of [349, 0, 10_000_000, 1.5]) {
      await expect(casos.fijar.ejecutar(dueno, { numeracionId: creada.id, numero })).rejects.toThrow(
        NumeroInicialNoPermitido,
      );
    }
  });
});
