import { beforeEach, describe, expect, it } from 'vitest';
import { CambioSinEfecto } from '../../../dominio/errores-de-animales.js';
import { AplicacionConDescarga, AplicacionSinDescarga } from '../../../dominio/errores-de-sanidad.js';
import { MotivoMuyCorto } from '../../../dominio/errores-de-traslados.js';
import {
  escenario,
  operador,
  simularDescarga,
  solicitudDeAplicacion,
  type EscenarioDeSanidad,
} from '../../../pruebas/escenario-de-sanidad.js';
import type { SolicitudDeAplicacion } from '../../dto/aplicacion-sanitaria.dto.js';

let e: EscenarioDeSanidad;

const solicitud = (animalId: string, cambios: Partial<SolicitudDeAplicacion> = {}) =>
  solicitudDeAplicacion(e.ivermectinaId, animalId, cambios);

const conDescarga = (id: string) => simularDescarga(e.aplicaciones, id);

beforeEach(async () => {
  e = await escenario();
});

describe('los retiros del animal', () => {
  it('la sanidad dice hasta cuándo sigue en retiro, con el que más dura', async () => {
    await e.registrar.ejecutar(operador, solicitud(e.vaca, { fecha: '2026-11-20' }));
    await e.registrar.ejecutar(operador, solicitud(e.vaca, { fecha: '2026-11-25', diasDeRetiroDeCarne: 10 }));

    const sanidad = await e.sanidad.ejecutar(operador, e.vaca);

    expect(sanidad.aplicaciones.map((a) => a.fecha)).toEqual(['2026-11-25', '2026-11-20']);
    expect(sanidad).toMatchObject({
      retiroDeLecheHasta: '2026-11-28',
      retiroDeCarneHasta: '2026-12-18',
      enRetiroDeLeche: false,
      enRetiroDeCarne: true,
    });
  });

  it('la lista «En retiro» trae los animales con retiro vigente, de la clase pedida', async () => {
    await e.registrar.ejecutar(operador, solicitud(e.vaca));
    await e.registrar.ejecutar(operador, solicitud(e.otra, { productoId: e.sinRetiroId }));

    const lista = await e.enRetiro.ejecutar(operador, {});

    expect(lista.map((a) => a.animalId)).toEqual([e.vaca]);
  });
});

describe('anular y eliminar', () => {
  it('eliminar una aplicación sin descarga deja la auditoría con cómo estaba', async () => {
    const { aplicacion } = await e.registrar.ejecutar(operador, solicitud(e.vaca));

    await e.eliminar.ejecutar(operador, aplicacion.id);

    expect(e.aplicaciones.cantidad).toBe(0);
    expect(e.auditoria.entradas).toMatchObject([
      { recurso: 'ganaderia.sanidad', accion: 'eliminar', registroId: aplicacion.id },
    ]);
  });

  it('una aplicación sin descarga no se anula y una con descarga no se elimina', async () => {
    const { aplicacion } = await e.registrar.ejecutar(operador, solicitud(e.vaca));
    await expect(
      e.anular.ejecutar(operador, { aplicacionId: aplicacion.id, solicitud: { motivo: 'Se equivocó de vaca' } }),
    ).rejects.toThrow(AplicacionSinDescarga);

    await conDescarga(aplicacion.id);

    await expect(e.eliminar.ejecutar(operador, aplicacion.id)).rejects.toThrow(AplicacionConDescarga);
    expect(e.auditoria.entradas).toHaveLength(0);
  });

  it('anular una con descarga la deja anulada, con auditoría, y ya no cuenta para el retiro', async () => {
    const { aplicacion } = await e.registrar.ejecutar(operador, solicitud(e.vaca));
    await conDescarga(aplicacion.id);

    const anulada = await e.anular.ejecutar(operador, {
      aplicacionId: aplicacion.id,
      solicitud: { motivo: 'Se equivocó de vaca' },
    });
    const sanidad = await e.sanidad.ejecutar(operador, e.vaca);

    expect(anulada).toMatchObject({ estado: 'anulada', motivoDeAnulacion: 'Se equivocó de vaca' });
    expect(e.auditoria.entradas).toMatchObject([
      { recurso: 'ganaderia.sanidad', accion: 'anular', registroId: aplicacion.id, motivo: 'Se equivocó de vaca' },
    ]);
    expect(sanidad).toMatchObject({ retiroDeCarneHasta: null, enRetiroDeCarne: false });
    expect(await e.enRetiro.ejecutar(operador, {})).toEqual([]);
  });

  it('el motivo corto y anular dos veces se rechazan', async () => {
    const { aplicacion } = await e.registrar.ejecutar(operador, solicitud(e.vaca));
    await conDescarga(aplicacion.id);

    await expect(
      e.anular.ejecutar(operador, { aplicacionId: aplicacion.id, solicitud: { motivo: 'no' } }),
    ).rejects.toThrow(MotivoMuyCorto);
    await e.anular.ejecutar(operador, { aplicacionId: aplicacion.id, solicitud: { motivo: 'Se equivocó' } });
    await expect(
      e.anular.ejecutar(operador, { aplicacionId: aplicacion.id, solicitud: { motivo: 'Otra vez' } }),
    ).rejects.toThrow(CambioSinEfecto);
  });
});
