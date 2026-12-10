import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Animal } from '../../../dominio/animal.js';
import { AnimalDadoDeBaja } from '../../../dominio/errores-de-lotes.js';
import { AplicacionInvalida, ProductoSanitarioInactivo } from '../../../dominio/errores-de-sanidad.js';
import { FechaFutura } from '../../../dominio/fecha-no-futura.js';
import { JornadaCerrada } from '../../../dominio/jornada.js';
import { EventoFueraDeLaVida } from '../../../dominio/vida-del-animal.js';
import {
  JORNADA_ABIERTA,
  JORNADA_CERRADA,
  escenario,
  operador,
  solicitudDeAplicacion,
  type EscenarioDeSanidad,
} from '../../../pruebas/escenario-de-sanidad.js';
import type { SolicitudDeAplicacion } from '../../dto/aplicacion-sanitaria.dto.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';

let e: EscenarioDeSanidad;

const solicitud = (animalId: string, cambios: Partial<SolicitudDeAplicacion> = {}) =>
  solicitudDeAplicacion(e.ivermectinaId, animalId, cambios);

beforeEach(async () => {
  e = await escenario();
});

describe('registrar una aplicación', () => {
  it('calcula los retiros con los días del producto', async () => {
    const { aplicacion, repetido } = await e.registrar.ejecutar(operador, solicitud(e.vaca));

    expect(repetido).toBe(false);
    expect(aplicacion).toMatchObject({
      animalId: e.vaca,
      fecha: '2026-11-20',
      retiroDeLecheHasta: '2026-11-23',
      retiroDeCarneHasta: '2026-12-18',
      estado: 'vigente',
    });
  });

  it('la etiqueta manda: los días escritos reemplazan a los del producto', async () => {
    const { aplicacion } = await e.registrar.ejecutar(
      operador,
      solicitud(e.vaca, { diasDeRetiroDeLeche: 0, diasDeRetiroDeCarne: 60 }),
    );

    expect(aplicacion.retiroDeLecheHasta).toBeNull();
    expect(aplicacion.retiroDeCarneHasta).toBe('2027-01-19');
  });

  it('un producto sin días de retiro no deja retiro', async () => {
    const { aplicacion } = await e.registrar.ejecutar(operador, solicitud(e.vaca, { productoId: e.sinRetiroId }));

    expect(aplicacion).toMatchObject({ retiroDeLecheHasta: null, retiroDeCarneHasta: null });
  });

  it('guarda dosis, unidad y vía; la dosis sin unidad se rechaza', async () => {
    const { aplicacion } = await e.registrar.ejecutar(
      operador,
      solicitud(e.vaca, { dosis: '5', unidadDeDosis: 'ml', via: 'subcutanea', aplicadoPor: 'Veterinario' }),
    );

    expect(aplicacion).toMatchObject({ dosis: '5', unidadDeDosis: 'ml', via: 'subcutanea' });
    await expect(e.registrar.ejecutar(operador, solicitud(e.vaca, { dosis: '5' }))).rejects.toThrow(AplicacionInvalida);
    await expect(
      e.registrar.ejecutar(operador, solicitud(e.vaca, { dosis: '0', unidadDeDosis: 'ml' })),
    ).rejects.toThrow(AplicacionInvalida);
    await expect(e.registrar.ejecutar(operador, solicitud(e.vaca, { diasDeRetiroDeCarne: 400 }))).rejects.toThrow(
      AplicacionInvalida,
    );
  });

  it('rechaza lo que no se ve, el producto inactivo, la fecha futura y lo anterior al alta', async () => {
    const otroId = Identificador.nuevo().valor;
    await expect(e.registrar.ejecutar(operador, solicitud(otroId))).rejects.toThrow(RecursoNoEncontrado);
    await expect(e.registrar.ejecutar(operador, solicitud(e.vaca, { productoId: otroId }))).rejects.toThrow(
      RecursoNoEncontrado,
    );
    await expect(e.registrar.ejecutar(operador, solicitud(e.vaca, { productoId: e.inactivoId }))).rejects.toThrow(
      ProductoSanitarioInactivo,
    );
    await expect(e.registrar.ejecutar(operador, solicitud(e.vaca, { fecha: '2026-12-02' }))).rejects.toThrow(
      FechaFutura,
    );
    await expect(e.registrar.ejecutar(operador, solicitud(e.vaca, { fecha: '2026-08-31' }))).rejects.toThrow(
      EventoFueraDeLaVida,
    );
    expect(e.aplicaciones.cantidad).toBe(0);
  });

  it('no se aplica a un animal que ya salió del hato', async () => {
    const animal = (await e.base.repositorio.buscar(Identificador.desde(e.vaca)))!;
    await e.base.repositorio.guardar(Animal.reconstruir({ ...animal.instantanea(), estado: 'dado_de_baja' }));

    await expect(e.registrar.ejecutar(operador, solicitud(e.vaca))).rejects.toThrow(AnimalDadoDeBaja);
  });
});

describe('la clave de captura', () => {
  const clave = crypto.randomUUID();

  it('el reintento devuelve lo ya creado y no duplica', async () => {
    const primera = await e.registrar.ejecutar(operador, solicitud(e.vaca, { claveDeCaptura: clave }));
    const segunda = await e.registrar.ejecutar(operador, solicitud(e.vaca, { claveDeCaptura: clave }));

    expect(segunda.repetido).toBe(true);
    expect(segunda.aplicacion.id).toBe(primera.aplicacion.id);
    expect(e.aplicaciones.cantidad).toBe(1);
  });

  it('la misma clave con otro contenido u otro operador es un conflicto', async () => {
    await e.registrar.ejecutar(operador, solicitud(e.vaca, { claveDeCaptura: clave }));

    await expect(
      e.registrar.ejecutar(operador, solicitud(e.vaca, { claveDeCaptura: clave, diasDeRetiroDeCarne: 5 })),
    ).rejects.toThrow(ClaveDeCapturaReutilizada);
    await expect(e.registrar.ejecutar(operador, solicitud(e.otra, { claveDeCaptura: clave }))).rejects.toThrow(
      ClaveDeCapturaReutilizada,
    );
    const otro = { ...operador, usuarioId: crypto.randomUUID() };
    await expect(e.registrar.ejecutar(otro, solicitud(e.vaca, { claveDeCaptura: clave }))).rejects.toThrow(
      ClaveDeCapturaReutilizada,
    );
  });
});

describe('registrar en serie', () => {
  it('guarda toda la serie dentro de la jornada', async () => {
    const resultado = await e.registrarEnSerie.ejecutar(operador, {
      jornadaId: JORNADA_ABIERTA,
      aplicaciones: [solicitud(e.vaca), solicitud(e.otra)],
    });

    expect(resultado.map((r) => r.aplicacion.jornadaId)).toEqual([JORNADA_ABIERTA, JORNADA_ABIERTA]);
    expect(e.aplicaciones.cantidad).toBe(2);
  });

  it('una jornada cerrada no admite aplicaciones y el mensaje dice la fila que falló', async () => {
    await expect(
      e.registrarEnSerie.ejecutar(operador, { jornadaId: JORNADA_CERRADA, aplicaciones: [solicitud(e.vaca)] }),
    ).rejects.toThrow(JornadaCerrada);
    await expect(
      e.registrarEnSerie.ejecutar(operador, {
        jornadaId: null,
        aplicaciones: [solicitud(e.vaca), solicitud(e.otra, { productoId: e.inactivoId })],
      }),
    ).rejects.toThrow(/Aplicación 2 de la serie/);
  });
});
