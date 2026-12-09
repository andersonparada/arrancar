import { beforeEach, describe, expect, it } from 'vitest';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import { DarDeAltaAnimal } from '../animales/dar-de-alta-animal.js';
import { CambioSinEfecto } from '../../../dominio/errores-de-animales.js';
import { EventoSoloParaHembras } from '../../../dominio/errores-de-reproduccion.js';
import { ControlLecheroApagado, LecheEnRetiro } from '../../../dominio/errores-de-leche.js';
import { MotivoMuyCorto } from '../../../dominio/errores-de-traslados.js';
import { altaDePrueba } from '../../../pruebas/altas-de-prueba.js';
import { solicitudDeAplicacion } from '../../../pruebas/escenario-de-sanidad.js';
import { escenario, operador, solicitudDeControl, type EscenarioDeLeche } from '../../../pruebas/escenario-de-leche.js';
import { ControlLecheroYaRegistrado } from '../../errores-de-leche.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';

let e: EscenarioDeLeche;

/** La vaca recibió ivermectina el 20 de noviembre: su leche está en retiro hasta el 23. */
const ponerEnRetiro = () =>
  e.sanidad.registrar.ejecutar(
    operador,
    solicitudDeAplicacion(e.sanidad.ivermectinaId, e.sanidad.vaca, { fecha: '2026-11-20' }),
  );

beforeEach(async () => {
  e = await escenario();
});

describe('registrar un control lechero', () => {
  it('guarda los litros de la vaca y el destino, sin forzado', async () => {
    const { control, repetido } = await e.registrarControl.ejecutar(operador, solicitudDeControl(e.sanidad.vaca));

    expect(repetido).toBe(false);
    expect(control).toMatchObject({ litros: '14.50', destino: 'venta', retiroForzado: false });
  });

  it('con el control apagado en la configuración no se registra', async () => {
    e.configuracionDeLeche.controlEncendido = false;

    await expect(e.registrarControl.ejecutar(operador, solicitudDeControl(e.sanidad.vaca))).rejects.toThrow(
      ControlLecheroApagado,
    );
  });

  it('una hembra no tiene dos controles el mismo día', async () => {
    await e.registrarControl.ejecutar(operador, solicitudDeControl(e.sanidad.vaca));

    await expect(e.registrarControl.ejecutar(operador, solicitudDeControl(e.sanidad.vaca))).rejects.toThrow(
      ControlLecheroYaRegistrado,
    );
  });

  it('repetir la misma clave de captura devuelve el control ya creado; con otro contenido es un conflicto', async () => {
    const clave = crypto.randomUUID();
    const solicitud = solicitudDeControl(e.sanidad.vaca, { claveDeCaptura: clave });
    await e.registrarControl.ejecutar(operador, solicitud);

    const otraVez = await e.registrarControl.ejecutar(operador, solicitud);

    expect(otraVez.repetido).toBe(true);
    expect(e.controles.registros.size).toBe(1);
    await expect(e.registrarControl.ejecutar(operador, { ...solicitud, litros: '20' })).rejects.toThrow(
      ClaveDeCapturaReutilizada,
    );
  });
});

describe('la leche de una hembra en retiro', () => {
  it('no se vende: se rechaza, pero el descarte y los terneros sí se registran', async () => {
    await ponerEnRetiro();
    const enVenta = solicitudDeControl(e.sanidad.vaca, { fecha: '2026-11-21' });

    await expect(e.registrarControl.ejecutar(operador, enVenta)).rejects.toThrow(LecheEnRetiro);
    await e.registrarControl.ejecutar(operador, { ...enVenta, destino: 'descarte' });

    expect(e.controles.registros.size).toBe(1);
  });

  it('pasado el retiro se vende sin forzar', async () => {
    await ponerEnRetiro();

    const { control } = await e.registrarControl.ejecutar(
      operador,
      solicitudDeControl(e.sanidad.vaca, { fecha: '2026-11-24' }),
    );

    expect(control.retiroForzado).toBe(false);
  });

  it('con el permiso y un motivo se fuerza: queda marcado y en la auditoría `autorizar`', async () => {
    await ponerEnRetiro();
    e.permisos.permitidos = ['ganaderia.retiros.forzar'];
    const motivo = 'La planta lo exigió, análisis limpio';
    const solicitud = solicitudDeControl(e.sanidad.vaca, { fecha: '2026-11-21', forzarRetiro: { motivo } });

    const { control } = await e.registrarControl.ejecutar(operador, solicitud);

    expect(control.retiroForzado).toBe(true);
    expect(e.auditoria.entradas).toMatchObject([
      {
        recurso: 'ganaderia.retiros',
        accion: 'autorizar',
        registroId: control.id,
        motivo,
        anterior: { operacion: 'control_lechero', animalId: e.sanidad.vaca, retiroHasta: '2026-11-23' },
      },
    ]);
  });

  it('sin el permiso no se fuerza, y un motivo corto tampoco', async () => {
    await ponerEnRetiro();
    const forzado = (motivo: string) =>
      solicitudDeControl(e.sanidad.vaca, { fecha: '2026-11-21', forzarRetiro: { motivo } });

    await expect(e.registrarControl.ejecutar(operador, forzado('Motivo largo y claro'))).rejects.toThrow(
      AccesoDenegado,
    );
    e.permisos.permitidos = ['ganaderia.retiros.forzar'];
    await expect(e.registrarControl.ejecutar(operador, forzado('corto'))).rejects.toThrow(MotivoMuyCorto);
    expect(e.auditoria.entradas).toHaveLength(0);
  });
});

describe('otras reglas del control', () => {
  it('un macho no lleva control lechero', async () => {
    const alta = new DarDeAltaAnimal(e.sanidad.base.dependencias);
    const toro = altaDePrueba('T-1', { sexo: 'macho', categoria: 'toro', proposito: 'reproductor' });
    const machoId = (await alta.ejecutar(operador, toro)).animal.id;

    await expect(e.registrarControl.ejecutar(operador, solicitudDeControl(machoId))).rejects.toThrow(
      EventoSoloParaHembras,
    );
  });

  it('corregir cambia los litros, deja la auditoría con cómo estaban y no admite un cambio sin efecto', async () => {
    const { control } = await e.registrarControl.ejecutar(operador, solicitudDeControl(e.sanidad.vaca));
    const igual = { fecha: '2026-11-20', litros: '14.5', destino: 'venta' as const, forzarRetiro: null };

    await expect(e.corregirControl.ejecutar(operador, { controlId: control.id, solicitud: igual })).rejects.toThrow(
      CambioSinEfecto,
    );
    const corregido = await e.corregirControl.ejecutar(operador, {
      controlId: control.id,
      solicitud: { ...igual, litros: '16' },
    });

    expect(corregido.litros).toBe('16.00');
    expect(e.auditoria.entradas).toMatchObject([
      { recurso: 'ganaderia.leche', accion: 'corregir', anterior: { litros: '14.50' } },
    ]);
  });

  it('eliminar quita el control y deja la auditoría con cómo estaba', async () => {
    const { control } = await e.registrarControl.ejecutar(operador, solicitudDeControl(e.sanidad.vaca));

    await e.eliminarControl.ejecutar(operador, control.id);

    expect(e.controles.registros.size).toBe(0);
    expect(e.auditoria.entradas).toMatchObject([
      { recurso: 'ganaderia.leche', accion: 'eliminar', registroId: control.id },
    ]);
  });

  it('la serie guarda todos o ninguno y dice qué fila falló', async () => {
    const buena = { ...solicitudDeControl(e.sanidad.vaca), claveDeCaptura: null };
    const repetida = { ...buena, fecha: '2026-11-20' };
    const { jornadaId: _sin, ...fila } = { ...buena, jornadaId: null };

    await expect(
      e.registrarControlesEnSerie.ejecutar(operador, { jornadaId: null, controles: [fila, repetida] }),
    ).rejects.toThrow(/Control 2 de la serie/);
  });
});
