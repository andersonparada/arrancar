import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { PeriodoCerradoEnGanaderia } from '../../../dominio/errores-de-cierre.js';
import { ConteoCerrado, ConteoInvalido } from '../../../dominio/errores-de-conteos.js';
import { FechaFutura } from '../../../dominio/fecha-no-futura.js';
import { EspecieNoHabilitada } from '../../../dominio/habilitacion-de-especies.js';
import { Jornada, JornadaCerrada } from '../../../dominio/jornada.js';
import {
  POTRERO,
  POTRERO_AJENO,
  apertura,
  escenario,
  linea,
  operador,
  type Escenario,
} from '../../../pruebas/escenario-de-conteos.js';
import type { SolicitudDeLineaDeConteo } from '../../dto/conteo.dto.js';

let e: Escenario;

beforeEach(async () => {
  e = await escenario();
});

describe('abrir un conteo', () => {
  it('abre el conteo de una finca y lo muestra abierto y sin líneas', async () => {
    const conteo = await e.abrir.ejecutar(operador, apertura());
    expect(conteo).toMatchObject({ estado: 'abierto', responsable: 'Don Pedro', lineas: [], totalEnSistema: null });
  });

  it('rechaza una fecha futura y una finca que no se ve', async () => {
    await expect(e.abrir.ejecutar(operador, apertura({ fecha: '2026-12-20' }))).rejects.toThrow(FechaFutura);
    await expect(e.abrir.ejecutar(operador, apertura({ localidadId: 'ajena' }))).rejects.toThrow(RecursoNoEncontrado);
  });

  it('acepta una jornada de conteo de la misma finca y rechaza la de otra finca, otra actividad o inexistente', async () => {
    const jornada = (actividad: 'conteo' | 'pesaje', localidadId = 'finca') =>
      Jornada.abrir(Identificador.desde(operador.empresaId), {
        fecha: '2026-12-10',
        localidadId,
        loteId: null,
        actividad,
        responsable: 'Pedro',
        observaciones: null,
      });
    const buena = jornada('conteo');
    const deOtraActividad = jornada('pesaje');
    const deOtraFinca = jornada('conteo', 'otra-finca');
    [buena, deOtraActividad, deOtraFinca].forEach((j) => e.jornadas.poner(j));

    const abierto = await e.abrir.ejecutar(operador, apertura({ jornadaId: buena.id.valor }));
    expect(abierto.jornadaId).toBe(buena.id.valor);
    for (const mala of [deOtraActividad, deOtraFinca])
      await expect(e.abrir.ejecutar(operador, apertura({ jornadaId: mala.id.valor }))).rejects.toThrow(ConteoInvalido);
    await expect(e.abrir.ejecutar(operador, apertura({ jornadaId: Identificador.nuevo().valor }))).rejects.toThrow(
      RecursoNoEncontrado,
    );
  });

  it('rechaza una jornada de conteo ya cerrada', async () => {
    const cerrada = Jornada.abrir(Identificador.desde(operador.empresaId), {
      fecha: '2026-12-10',
      localidadId: 'finca',
      loteId: null,
      actividad: 'conteo',
      responsable: 'Pedro',
      observaciones: null,
    });
    cerrada.cerrar();
    e.jornadas.poner(cerrada);
    await expect(e.abrir.ejecutar(operador, apertura({ jornadaId: cerrada.id.valor }))).rejects.toThrow(JornadaCerrada);
  });
});

describe('contar', () => {
  it('reemplaza las líneas cada vez que se guardan', async () => {
    const { id } = await e.abrir.ejecutar(operador, apertura());
    await e.lineas.ejecutar(operador, { conteoId: id, solicitud: { lineas: [linea(), linea({ categoria: 'toro' })] } });

    const ficha = await e.lineas.ejecutar(operador, {
      conteoId: id,
      solicitud: { lineas: [linea({ cabezasContadas: 7 })] },
    });

    expect(ficha.lineas).toHaveLength(1);
    expect(ficha).toMatchObject({ totalContadas: 7, totalEnSistema: null });
  });

  it('rechaza cortes repetidos, categorías de otra especie, potrero en un conteo por finca, y cabezas negativas', async () => {
    const { id } = await e.abrir.ejecutar(operador, apertura());
    const guardar = (lineas: SolicitudDeLineaDeConteo[]) =>
      e.lineas.ejecutar(operador, { conteoId: id, solicitud: { lineas } });

    await expect(guardar([linea(), linea({ cabezasContadas: 3 })])).rejects.toThrow(ConteoInvalido);
    await expect(guardar([linea({ categoria: 'cerda' })])).rejects.toThrow(ConteoInvalido);
    await expect(guardar([linea({ parcelaId: POTRERO })])).rejects.toThrow(ConteoInvalido);
    await expect(guardar([linea({ cabezasContadas: -1 })])).rejects.toThrow(ConteoInvalido);
  });

  it('rechaza una especie que la empresa no habilitó y un potrero de otra finca o que no existe', async () => {
    const soloBovinos = await escenario(['bovino']);
    const { id } = await soloBovinos.abrir.ejecutar(operador, apertura());
    await expect(
      soloBovinos.lineas.ejecutar(operador, { conteoId: id, solicitud: { lineas: [linea({ especie: 'bubalino' })] } }),
    ).rejects.toThrow(EspecieNoHabilitada);

    const conteo = await e.abrir.ejecutar(operador, apertura({ alcance: 'potrero' }));
    const conPotrero = (parcelaId: string) =>
      e.lineas.ejecutar(operador, { conteoId: conteo.id, solicitud: { lineas: [linea({ parcelaId })] } });
    await expect(conPotrero(POTRERO_AJENO)).rejects.toThrow(ConteoInvalido);
    await expect(conPotrero(Identificador.nuevo().valor)).rejects.toThrow(RecursoNoEncontrado);
    expect((await conPotrero(POTRERO)).lineas).toHaveLength(1);
  });

  it('guarda los animales vistos sin repetidos y rechaza uno que no se ve', async () => {
    const { id } = await e.abrir.ejecutar(operador, apertura());
    const a1 = await e.darDeAlta('A-1');

    const ficha = await e.animales.ejecutar(operador, { conteoId: id, solicitud: { animalIds: [a1, a1] } });

    expect(ficha.animalesContados).toBe(1);
    await expect(
      e.animales.ejecutar(operador, { conteoId: id, solicitud: { animalIds: [Identificador.nuevo().valor] } }),
    ).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('el alcance del conteo', () => {
  it('sin decirlo se abre con el de la configuración y contar puede cambiarlo', async () => {
    const porOmision = await e.abrir.ejecutar(operador, apertura());
    e.configuracion.alcanceDeConteo = 'potrero';
    const configurado = await e.abrir.ejecutar(operador, apertura());
    const pedido = await e.abrir.ejecutar(operador, apertura({ alcance: 'finca' }));

    expect([porOmision.alcance, configurado.alcance, pedido.alcance]).toEqual(['finca', 'potrero', 'finca']);
    const cambiado = await e.lineas.ejecutar(operador, {
      conteoId: pedido.id,
      solicitud: { alcance: 'potrero', lineas: [linea({ parcelaId: POTRERO }), linea()] },
    });
    expect(cambiado).toMatchObject({ alcance: 'potrero', totalContadas: 20 });
  });
});

describe('cerrar un conteo', () => {
  it('fija la foto del sistema por corte y muestra faltantes y sobrantes', async () => {
    const { id } = await e.abrir.ejecutar(operador, apertura());
    await e.lineas.ejecutar(operador, {
      conteoId: id,
      solicitud: { lineas: [linea({ cabezasContadas: 8 }), linea({ categoria: 'toro', cabezasContadas: 3 })] },
    });
    e.hato.filas = [
      { especie: 'bovino', categoria: 'vaca', propiedad: 'propio', parcelaId: null, loteId: null, cabezas: 10 },
      { especie: 'bovino', categoria: 'vaca', propiedad: 'propio', parcelaId: POTRERO, loteId: null, cabezas: 2 },
      { especie: 'bovino', categoria: 'toro', propiedad: 'propio', parcelaId: null, loteId: null, cabezas: 1 },
    ];

    const ficha = await e.cerrar.ejecutar(operador, id);

    const vacas = ficha.lineas.find((l) => l.categoria === 'vaca');
    const toros = ficha.lineas.find((l) => l.categoria === 'toro');
    expect(ficha).toMatchObject({ estado: 'cerrado', totalContadas: 11, totalEnSistema: 13 });
    expect(vacas).toMatchObject({ cabezasEnSistema: 12, diferencia: -4, clase: 'faltante' });
    expect(toros).toMatchObject({ cabezasEnSistema: 1, diferencia: 2, clase: 'sobrante' });
  });

  it('por potrero compara cada potrero con el suyo y el ganado sin potrero entra con cero', async () => {
    const { id } = await e.abrir.ejecutar(operador, apertura({ alcance: 'potrero' }));
    await e.lineas.ejecutar(operador, { conteoId: id, solicitud: { lineas: [linea({ parcelaId: POTRERO })] } });
    e.hato.filas = [
      { especie: 'bovino', categoria: 'vaca', propiedad: 'propio', parcelaId: null, loteId: null, cabezas: 4 },
      { especie: 'bovino', categoria: 'vaca', propiedad: 'propio', parcelaId: POTRERO, loteId: null, cabezas: 10 },
    ];

    const ficha = await e.cerrar.ejecutar(operador, id);

    expect(ficha.lineas[0]).toMatchObject({ cabezasEnSistema: 10, diferencia: 0, clase: 'cuadra' });
    expect(ficha.lineas[1]).toMatchObject({ parcelaId: null, cabezasContadas: 0, cabezasEnSistema: 4 });
  });

  it('no cierra sin líneas, ya no se edita cerrado y no se cierra dos veces', async () => {
    const { id } = await e.abrir.ejecutar(operador, apertura());
    await expect(e.cerrar.ejecutar(operador, id)).rejects.toThrow(ConteoInvalido);
    await e.lineas.ejecutar(operador, { conteoId: id, solicitud: { lineas: [linea()] } });
    await e.cerrar.ejecutar(operador, id);

    await expect(e.lineas.ejecutar(operador, { conteoId: id, solicitud: { lineas: [linea()] } })).rejects.toThrow(
      ConteoCerrado,
    );
    await expect(e.animales.ejecutar(operador, { conteoId: id, solicitud: { animalIds: [] } })).rejects.toThrow(
      ConteoCerrado,
    );
    await expect(e.cerrar.ejecutar(operador, id)).rejects.toThrow(ConteoCerrado);
  });

  it('no cierra un conteo cuya fecha cae dentro del cierre de Ganadería', async () => {
    const { id } = await e.abrir.ejecutar(operador, apertura({ fecha: '2026-06-30' }));
    await e.lineas.ejecutar(operador, { conteoId: id, solicitud: { lineas: [linea()] } });
    await e.cierres.agregar({ accion: 'cerrar', cerradoHasta: '2026-06-30', motivo: null });

    await expect(e.cerrar.ejecutar(operador, id)).rejects.toThrow(PeriodoCerradoEnGanaderia);
  });
});
