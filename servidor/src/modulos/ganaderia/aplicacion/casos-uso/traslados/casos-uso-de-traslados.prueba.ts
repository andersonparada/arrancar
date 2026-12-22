import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CambioSinEfecto, PotreroObligatorio } from '../../../dominio/errores-de-animales.js';
import {
  AnimalesDeVariasFincas,
  LocalidadFueraDeAlcance,
  TrasladoInvalido,
  TrasladoNoEsElUltimo,
} from '../../../dominio/errores-de-traslados.js';
import { FechaFutura } from '../../../dominio/fecha-no-futura.js';
import { ConfiguracionDeGanaderiaFija } from '../../../pruebas/dobles-de-ganaderia.js';
import { dependenciasDeTrasladosEnMemoria } from '../../../pruebas/dobles-de-traslados.js';
import type { SolicitudDeTraslado } from '../../dto/traslado.dto.js';
import { AnularTraslado } from './anular-traslado.js';
import { Trasladar } from './trasladar.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeTraslado> = {}): SolicitudDeTraslado => ({
  fecha: '2026-11-01',
  animalIds: ['a1', 'a2'],
  loteId: null,
  localidadDeDestinoId: 'otra-finca',
  parcelaDeDestinoId: null,
  guiaDeMovilizacion: null,
  fechaDeLaGuia: null,
  transportista: null,
  placa: null,
  observaciones: null,
  ...cambios,
});

function escenario() {
  const parte = dependenciasDeTrasladosEnMemoria();
  parte.hato.poner({ id: 'a1' });
  parte.hato.poner({ id: 'a2', parcelaId: 'p1' });
  return {
    ...parte,
    trasladar: new Trasladar(parte.dependencias),
    anular: new AnularTraslado(parte.dependencias),
  };
}

let e: ReturnType<typeof escenario>;

beforeEach(() => {
  e = escenario();
});

describe('el potrero obligatorio en los traslados', () => {
  const trasladarExigiendoPotrero = () => {
    const configuracion = new ConfiguracionDeGanaderiaFija();
    configuracion.exigePotrero = true;
    return new Trasladar({ ...e.dependencias, configuracion });
  };

  it('sin potrero de destino no traslada', async () => {
    await expect(trasladarExigiendoPotrero().ejecutar(operador, solicitud())).rejects.toThrow(PotreroObligatorio);
    expect(e.publicador.nombres()).toEqual([]);
  });
});

describe('trasladar entre fincas', () => {
  it('mueve los animales, numera el traslado, publica un solo evento y avisa que falta la guía', async () => {
    const { traslado, avisos } = await e.trasladar.ejecutar(operador, solicitud());

    expect(traslado).toMatchObject({ numero: 1, clase: 'entre_fincas', cabezas: 2, estado: 'vigente' });
    expect(avisos.map((aviso) => aviso.codigo)).toEqual(['guia_de_movilizacion_faltante']);
    expect(e.hato.datos.get('a1')).toMatchObject({ localidadId: 'otra-finca' });
    expect(e.publicador.nombres()).toEqual(['ganaderia.animales_trasladados']);
  });

  it('con guía no avisa; los animales de un lote salen de él y se avisa', async () => {
    e.hato.poner({ id: 'a3', loteId: 'lote-1' });

    const { avisos } = await e.trasladar.ejecutar(
      operador,
      solicitud({ animalIds: ['a3'], guiaDeMovilizacion: 'G-1', fechaDeLaGuia: '2026-11-01' }),
    );

    expect(avisos.map((aviso) => aviso.codigo)).toEqual(['animales_salieron_del_lote']);
    expect(e.hato.datos.get('a3')?.loteId).toBeNull();
  });

  it('rechaza lo que no cumple y no deja nada escrito', async () => {
    const intentar = (cambios: Partial<SolicitudDeTraslado>) => e.trasladar.ejecutar(operador, solicitud(cambios));

    await expect(intentar({ fecha: '2027-01-01' })).rejects.toThrow(FechaFutura);
    await expect(intentar({ animalIds: ['a1'], loteId: 'lote-1' })).rejects.toThrow(TrasladoInvalido);
    await expect(intentar({ animalIds: null })).rejects.toThrow(TrasladoInvalido);
    await expect(intentar({ animalIds: ['a1', 'nadie'] })).rejects.toThrow(RecursoNoEncontrado);
    await expect(intentar({ localidadDeDestinoId: 'ajena' })).rejects.toThrow(RecursoNoEncontrado);
    e.hato.poner({ id: 'b1', localidadId: 'otra-finca' });
    await expect(intentar({ animalIds: ['a1', 'b1'] })).rejects.toThrow(AnimalesDeVariasFincas);
    expect(e.traslados.registros.size).toBe(0);
  });
});

describe('trasladar dentro de la finca', () => {
  it('cambia de potrero, sin guía ni aviso', async () => {
    const dentro = solicitud({ localidadDeDestinoId: 'finca', parcelaDeDestinoId: 'p2' });

    const { traslado, avisos } = await e.trasladar.ejecutar(operador, dentro);

    expect(traslado.clase).toBe('interno');
    expect(avisos).toEqual([]);
    expect(e.hato.datos.get('a2')).toMatchObject({ localidadId: 'finca', parcelaId: 'p2' });
  });

  it('exige potrero de destino y que cambie de potrero', async () => {
    await expect(e.trasladar.ejecutar(operador, solicitud({ localidadDeDestinoId: 'finca' }))).rejects.toThrow(
      TrasladoInvalido,
    );
    const igual = solicitud({ localidadDeDestinoId: 'finca', parcelaDeDestinoId: 'p1' });
    await expect(e.trasladar.ejecutar(operador, igual)).rejects.toThrow(CambioSinEfecto);
  });
});

describe('anular un traslado', () => {
  it('restituye las ubicaciones y lo deja en la auditoría con su motivo', async () => {
    const { traslado } = await e.trasladar.ejecutar(operador, solicitud());

    const anulado = await e.anular.ejecutar(operador, {
      trasladoId: traslado.id,
      solicitud: { motivo: 'Se digitó mal' },
    });

    expect(anulado).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'Se digitó mal' });
    expect(e.hato.datos.get('a1')).toMatchObject({ localidadId: 'finca' });
    expect(e.hato.ubicaciones.filter((u) => u.hasta === null)).toHaveLength(2);
    expect(e.auditoria.entradas).toEqual([
      expect.objectContaining({ recurso: 'ganaderia.traslados', accion: 'anular', motivo: 'Se digitó mal' }),
    ]);
  });

  it('solo anula el último traslado de cada animal y una sola vez', async () => {
    const primero = (await e.trasladar.ejecutar(operador, solicitud())).traslado;
    await e.trasladar.ejecutar(
      operador,
      solicitud({ fecha: '2026-11-10', localidadDeDestinoId: 'finca', parcelaDeDestinoId: 'p9' }),
    );
    const anular = (id: string) => e.anular.ejecutar(operador, { trasladoId: id, solicitud: { motivo: 'Por error' } });

    await expect(anular(primero.id)).rejects.toThrow(TrasladoNoEsElUltimo);
  });

  it('no anula si después un animal entró a un lote de la finca de destino', async () => {
    const { traslado } = await e.trasladar.ejecutar(operador, solicitud());
    e.hato.datos.set('a1', { ...e.hato.datos.get('a1')!, loteId: 'lote-destino' });

    await expect(
      e.anular.ejecutar(operador, { trasladoId: traslado.id, solicitud: { motivo: 'Por error' } }),
    ).rejects.toThrow(TrasladoNoEsElUltimo);
  });

  it('con una sola de las dos fincas no escribe nada', async () => {
    const { traslado } = await e.trasladar.ejecutar(operador, solicitud());
    e.traslados.escribe = false;

    await expect(
      e.anular.ejecutar(operador, { trasladoId: traslado.id, solicitud: { motivo: 'Por error' } }),
    ).rejects.toThrow(LocalidadFueraDeAlcance);
  });
});
