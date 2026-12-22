import { beforeEach, describe, expect, it } from 'vitest';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { CambioSinEfecto } from '../../../dominio/errores-de-animales.js';
import { PeriodoCerradoEnGanaderia } from '../../../dominio/errores-de-cierre.js';
import { ConteoSinCerrar, FaltanteNoCorresponde } from '../../../dominio/errores-de-conteos.js';
import {
  apertura,
  escenario,
  linea,
  operador,
  POTRERO,
  type Escenario,
} from '../../../pruebas/escenario-de-conteos.js';

let e: Escenario;

beforeEach(async () => {
  e = await escenario();
});

describe('faltantes del conteo por arete', () => {
  async function conteoCerradoCon(animalesVistos: string[]) {
    const { id } = await e.abrir.ejecutar(operador, apertura());
    await e.lineas.ejecutar(operador, { conteoId: id, solicitud: { lineas: [linea()] } });
    await e.animales.ejecutar(operador, { conteoId: id, solicitud: { animalIds: animalesVistos } });
    await e.cerrar.ejecutar(operador, id);
    return id;
  }

  const delHato = (animalId: string, arete: string) => ({
    animalId,
    arete,
    diio: null,
    nombre: null,
    especie: 'bovino' as const,
    categoria: 'vaca',
    propiedad: 'propio' as const,
    parcelaId: null,
  });

  it('lista los animales del hato que no se vieron y solo con el conteo cerrado', async () => {
    const [a1, a2] = [await e.darDeAlta('A-1'), await e.darDeAlta('A-2')];
    e.hato.animales = [delHato(a1, 'A-1'), delHato(a2, 'A-2')];
    const abierto = await e.abrir.ejecutar(operador, apertura());
    await expect(e.faltantes.ejecutar(operador, abierto.id)).rejects.toThrow(ConteoSinCerrar);

    const id = await conteoCerradoCon([a1]);

    expect((await e.faltantes.ejecutar(operador, id)).map((f) => f.arete)).toEqual(['A-2']);
  });

  it('en un conteo por potrero, los animales de los potreros no contados no son faltantes ni se confirman', async () => {
    const [a1, a2, a3] = [await e.darDeAlta('A-1'), await e.darDeAlta('A-2'), await e.darDeAlta('A-3')];
    const otroPotrero = Identificador.nuevo().valor;
    e.hato.animales = [
      { ...delHato(a1, 'A-1'), parcelaId: POTRERO },
      { ...delHato(a2, 'A-2'), parcelaId: POTRERO },
      { ...delHato(a3, 'A-3'), parcelaId: otroPotrero },
    ];
    const { id } = await e.abrir.ejecutar(operador, apertura({ alcance: 'potrero' }));
    await e.lineas.ejecutar(operador, { conteoId: id, solicitud: { lineas: [linea({ parcelaId: POTRERO })] } });
    await e.animales.ejecutar(operador, { conteoId: id, solicitud: { animalIds: [a1] } });
    await e.cerrar.ejecutar(operador, id);

    expect((await e.faltantes.ejecutar(operador, id)).map((f) => f.arete)).toEqual(['A-2']);
    await expect(
      e.faltante.ejecutar(operador, {
        conteoId: id,
        solicitud: { animalId: a3, tipo: 'robo', detalleDeCausa: 'x', observaciones: null },
      }),
    ).rejects.toThrow(FaltanteNoCorresponde);
  });

  it('por potrero, los animales sin potrero que no se vieron son faltantes si el conteo tiene ese corte', async () => {
    const [a1, a2] = [await e.darDeAlta('A-1'), await e.darDeAlta('A-2')];
    e.hato.animales = [{ ...delHato(a1, 'A-1'), parcelaId: POTRERO }, delHato(a2, 'A-2')];
    e.hato.filas = [
      { especie: 'bovino', categoria: 'vaca', propiedad: 'propio', parcelaId: null, loteId: null, cabezas: 1 },
    ];
    const { id } = await e.abrir.ejecutar(operador, apertura({ alcance: 'potrero' }));
    await e.lineas.ejecutar(operador, { conteoId: id, solicitud: { lineas: [linea({ parcelaId: POTRERO })] } });
    await e.animales.ejecutar(operador, { conteoId: id, solicitud: { animalIds: [a1] } });
    await e.cerrar.ejecutar(operador, id);

    expect((await e.faltantes.ejecutar(operador, id)).map((f) => f.arete)).toEqual(['A-2']);
  });

  it('sin animales vistos no hay faltantes: el conteo solo sabe cuántas cabezas', async () => {
    e.hato.animales = [delHato(await e.darDeAlta('A-1'), 'A-1')];
    const id = await conteoCerradoCon([]);
    expect(await e.faltantes.ejecutar(operador, id)).toEqual([]);
  });

  it('confirma el faltante como baja de la fecha del conteo, con el detalle por omisión', async () => {
    const [a1, a2] = [await e.darDeAlta('A-1'), await e.darDeAlta('A-2')];
    e.hato.animales = [delHato(a1, 'A-1'), delHato(a2, 'A-2')];
    const id = await conteoCerradoCon([a1]);

    await e.faltante.ejecutar(operador, {
      conteoId: id,
      solicitud: { animalId: a2, tipo: 'extravio', detalleDeCausa: null, observaciones: null },
    });

    expect(e.bajasPedidas).toEqual([
      expect.objectContaining({
        animalId: a2,
        fecha: '2026-12-10',
        tipo: 'extravio',
        detalleDeCausa: 'Faltante en el conteo del 2026-12-10',
      }),
    ]);
  });

  it('rechaza confirmar como faltante a un animal que se vio, sin el permiso de bajas o con el conteo abierto', async () => {
    const [a1, a2] = [await e.darDeAlta('A-1'), await e.darDeAlta('A-2')];
    e.hato.animales = [delHato(a1, 'A-1'), delHato(a2, 'A-2')];
    const id = await conteoCerradoCon([a1]);
    const pedir = (animalId: string, conteoId = id) =>
      e.faltante.ejecutar(operador, {
        conteoId,
        solicitud: { animalId, tipo: 'robo', detalleDeCausa: 'Se lo llevaron', observaciones: null },
      });

    await expect(pedir(a1)).rejects.toThrow(FaltanteNoCorresponde);
    const abierto = await e.abrir.ejecutar(operador, apertura());
    await expect(pedir(a2, abierto.id)).rejects.toThrow(ConteoSinCerrar);
    e.permisos.permitidos = [];
    await expect(pedir(a2)).rejects.toThrow(AccesoDenegado);
    expect(e.bajasPedidas).toHaveLength(0);
  });
});

describe('anular un conteo', () => {
  it('anula con motivo y deja en la auditoría el conteo con sus líneas', async () => {
    const { id } = await e.abrir.ejecutar(operador, apertura());
    await e.lineas.ejecutar(operador, { conteoId: id, solicitud: { lineas: [linea()] } });

    const anulado = await e.anular.ejecutar(operador, {
      conteoId: id,
      solicitud: { motivo: 'Se contó la finca equivocada' },
    });

    expect(anulado).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Se contó la finca equivocada' });
    expect(e.auditoria.entradas).toEqual([
      expect.objectContaining({
        recurso: 'ganaderia.conteos',
        accion: 'anular',
        registroId: id,
        anterior: expect.objectContaining({ estado: 'abierto', lineas: [expect.anything()] }),
      }),
    ]);
  });

  it('no anula dos veces ni un conteo cerrado dentro del cierre de Ganadería', async () => {
    const { id } = await e.abrir.ejecutar(operador, apertura({ fecha: '2026-06-30' }));
    await e.lineas.ejecutar(operador, { conteoId: id, solicitud: { lineas: [linea()] } });
    await e.cerrar.ejecutar(operador, id);
    await e.cierres.agregar({ accion: 'cerrar', cerradoHasta: '2026-06-30', motivo: null });
    const anular = () => e.anular.ejecutar(operador, { conteoId: id, solicitud: { motivo: 'Fue un error' } });

    await expect(anular()).rejects.toThrow(PeriodoCerradoEnGanaderia);

    const otro = await e.abrir.ejecutar(operador, apertura());
    await e.anular.ejecutar(operador, { conteoId: otro.id, solicitud: { motivo: 'Fue un error' } });
    await expect(e.anular.ejecutar(operador, { conteoId: otro.id, solicitud: { motivo: 'Otra vez' } })).rejects.toThrow(
      CambioSinEfecto,
    );
  });

  it('lista los conteos del más reciente al más antiguo y filtra por estado', async () => {
    await e.abrir.ejecutar(operador, apertura({ fecha: '2026-11-01' }));
    const reciente = await e.abrir.ejecutar(operador, apertura({ fecha: '2026-12-01' }));
    await e.anular.ejecutar(operador, { conteoId: reciente.id, solicitud: { motivo: 'Fue un error' } });

    expect((await e.listar.ejecutar(operador, {})).map((c) => c.fecha)).toEqual(['2026-12-01', '2026-11-01']);
    expect(await e.listar.ejecutar(operador, { estado: 'anulado' })).toHaveLength(1);
  });
});
