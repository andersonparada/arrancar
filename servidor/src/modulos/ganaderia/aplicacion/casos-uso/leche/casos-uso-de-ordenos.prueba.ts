import { beforeEach, describe, expect, it } from 'vitest';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import { CambioSinEfecto } from '../../../dominio/errores-de-animales.js';
import { DestinosDeLecheNoCuadran, EntregasNoCuadran } from '../../../dominio/errores-de-leche.js';
import { FechaFutura } from '../../../dominio/fecha-no-futura.js';
import { EspecieNoHabilitada } from '../../../dominio/habilitacion-de-especies.js';
import { solicitudDeAplicacion } from '../../../pruebas/escenario-de-sanidad.js';
import { escenario, operador, solicitudDeOrdeno, type EscenarioDeLeche } from '../../../pruebas/escenario-de-leche.js';

let e: EscenarioDeLeche;

beforeEach(async () => {
  e = await escenario();
});

describe('registrar un ordeño', () => {
  it('repetir la misma clave de captura devuelve el ordeño ya creado; con otro contenido es un conflicto', async () => {
    const solicitud = solicitudDeOrdeno({ claveDeCaptura: crypto.randomUUID() });
    const primero = await e.registrarOrdeno.ejecutar(operador, solicitud);

    const otraVez = await e.registrarOrdeno.ejecutar(operador, solicitud);

    expect(primero.repetido).toBe(false);
    expect(otraVez).toMatchObject({ repetido: true, ordeno: { id: primero.ordeno.id } });
    expect(e.publicador.nombres()).toEqual(['ganaderia.leche_registrada']);
    await expect(e.registrarOrdeno.ejecutar(operador, { ...solicitud, observaciones: 'otra' })).rejects.toThrow(
      ClaveDeCapturaReutilizada,
    );
  });

  it('guarda los destinos y las entregas, con el nombre del comprador leído del tercero', async () => {
    const { ordeno } = await e.registrarOrdeno.ejecutar(operador, solicitudDeOrdeno());

    expect(ordeno).toMatchObject({ litrosTotales: '100.00', litrosEntregados: '80.00', especie: 'bovino' });
    expect(ordeno.entregas).toMatchObject([
      { comprador: 'Lácteos del Sur, S. A.', litros: '80.00', referencia: 'B-1' },
    ]);
  });

  it('anuncia la leche registrada con los litros por destino', async () => {
    await e.registrarOrdeno.ejecutar(operador, solicitudDeOrdeno());

    expect(e.publicador.nombres()).toEqual(['ganaderia.leche_registrada']);
    expect(e.publicador.publicados[0]).toMatchObject({
      datos: { litros: { total: '100.00', entregada: '80.00', merma: '2.00' } },
    });
  });

  it('avisa del consumo gravado en régimen general y no avisa en otro régimen', async () => {
    const general = await e.registrarOrdeno.ejecutar(operador, solicitudDeOrdeno());
    e.regimen.general = false;
    const otro = await e.registrarOrdeno.ejecutar(operador, solicitudDeOrdeno({ turno: 'tarde' }));

    expect(general.avisos.join(' ')).toContain('art. 3 num. 6');
    expect(otro.avisos).toEqual([]);
  });

  it('avisa de las hembras en retiro de leche de la finca el día del ordeño', async () => {
    const aplicacion = solicitudDeAplicacion(e.sanidad.ivermectinaId, e.sanidad.vaca, { fecha: '2026-11-19' });
    await e.sanidad.registrar.ejecutar(operador, aplicacion);
    const sinDescarte = solicitudDeOrdeno({ litrosDescartados: '0', litrosMerma: '5' });

    const { avisos } = await e.registrarOrdeno.ejecutar(operador, sinDescarte);

    expect(avisos.join(' ')).toContain('1 hembra(s)');
  });

  it('rechaza destinos que no suman, entregas que no suman, fechas futuras y especies sin habilitar', async () => {
    await expect(e.registrarOrdeno.ejecutar(operador, solicitudDeOrdeno({ litrosMerma: '0' }))).rejects.toThrow(
      DestinosDeLecheNoCuadran,
    );
    const pocas = [{ compradorId: null, comprador: 'Doña Rosa', litros: '10', referencia: null }];
    await expect(e.registrarOrdeno.ejecutar(operador, solicitudDeOrdeno({ entregas: pocas }))).rejects.toThrow(
      EntregasNoCuadran,
    );
    await expect(e.registrarOrdeno.ejecutar(operador, solicitudDeOrdeno({ fecha: '2026-12-02' }))).rejects.toThrow(
      FechaFutura,
    );
    await expect(e.registrarOrdeno.ejecutar(operador, solicitudDeOrdeno({ especie: 'caprino' }))).rejects.toThrow(
      EspecieNoHabilitada,
    );
    expect(e.ordenos.registros.size).toBe(0);
  });
});

describe('corregir y eliminar un ordeño', () => {
  it('corregir deja la auditoría con cómo estaba, con sus entregas, y anuncia el cambio', async () => {
    const { ordeno } = await e.registrarOrdeno.ejecutar(operador, solicitudDeOrdeno());
    const { localidadId, ...cambios } = solicitudDeOrdeno({ litrosEntregados: '70', litrosMerma: '12' });

    const corregido = await e.corregirOrdeno.ejecutar(operador, {
      ordenoId: ordeno.id,
      solicitud: {
        ...cambios,
        entregas: [{ compradorId: null, comprador: 'Doña Rosa', litros: '70', referencia: null }],
      },
    });

    expect(localidadId).toBe('finca');
    expect(corregido.ordeno.entregas).toMatchObject([{ comprador: 'Doña Rosa', litros: '70.00' }]);
    expect(e.auditoria.entradas).toMatchObject([
      { recurso: 'ganaderia.leche', accion: 'corregir', anterior: { litrosEntregados: '80.00' } },
    ]);
    expect(e.publicador.nombres()).toEqual(['ganaderia.leche_registrada', 'ganaderia.leche_corregida']);
  });

  it('corregir sin cambiar nada no es un cambio y no deja auditoría', async () => {
    const { ordeno } = await e.registrarOrdeno.ejecutar(operador, solicitudDeOrdeno());
    const { localidadId: _finca, claveDeCaptura: _clave, ...igual } = solicitudDeOrdeno();

    await expect(e.corregirOrdeno.ejecutar(operador, { ordenoId: ordeno.id, solicitud: igual })).rejects.toThrow(
      CambioSinEfecto,
    );
    expect(e.auditoria.entradas).toHaveLength(0);
  });

  it('eliminar quita el ordeño, deja la auditoría con cómo estaba y compensa lo anunciado', async () => {
    const { ordeno } = await e.registrarOrdeno.ejecutar(operador, solicitudDeOrdeno());

    await e.eliminarOrdeno.ejecutar(operador, ordeno.id);

    expect(e.ordenos.registros.size).toBe(0);
    expect(e.auditoria.entradas).toMatchObject([
      { recurso: 'ganaderia.leche', accion: 'eliminar', registroId: ordeno.id, anterior: { entregas: [{}] } },
    ]);
    expect(e.publicador.publicados.at(-1)).toMatchObject({ datos: { nuevo: null } });
  });
});

describe('el balance', () => {
  it('rechaza un rango al revés o de más de un año', async () => {
    const filtro = { desde: '2026-02-01', hasta: '2026-01-01', periodo: 'mes' as const };

    await expect(e.balance.ejecutar(operador, filtro)).rejects.toThrow(/posterior/);
    await expect(e.balance.ejecutar(operador, { ...filtro, desde: '2024-01-01', hasta: '2026-01-01' })).rejects.toThrow(
      /hasta un año/,
    );
  });
});
