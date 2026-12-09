/**
 * Los eventos de Inventarios se publican dentro de la transacción del hecho (CT-0a3): quedan en
 * `core.registro_de_eventos` al confirmar, y si la publicación falla no se guarda nada.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { EventoDominio } from '../modulos/core/compartido/dominio/evento-dominio.js';
import type { PublicadorEventos } from '../modulos/core/compartido/aplicacion/publicador-eventos.js';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { AnularDeterioro } from '../modulos/inventarios/aplicacion/casos-uso/deterioros/anular-deterioro.js';
import { RegistrarDeterioro } from '../modulos/inventarios/aplicacion/casos-uso/deterioros/registrar-deterioro.js';
import { CerrarMes } from '../modulos/inventarios/aplicacion/casos-uso/cierres/cerrar-mes.js';
import { ReabrirMes } from '../modulos/inventarios/aplicacion/casos-uso/cierres/reabrir-mes.js';
import { dependenciasDeCierres } from '../modulos/inventarios/composicion/cierres.js';
import { dependenciasDeDeterioros } from '../modulos/inventarios/composicion/deterioros.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes, reabrirMes } from './soporte/escenario-de-cierres.js';
import { entrada, prepararKardex, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';

const VISTA = { verCostos: true, veTodasLasBodegas: true };

const entorno = usarEntornoApi();
let e: EscenarioDeKardex;
let operador: Operador;

class PublicadorQueFalla implements PublicadorEventos {
  async publicar(_eventos: readonly EventoDominio[]): Promise<void> {
    throw new Error('La publicación falló');
  }
}

const filasDe = async (consulta: string, parametros: unknown[]) =>
  Number((await comoPropietario<{ filas: string }>(consulta, parametros))[0]!.filas);

const enElRegistro = (nombre: string) =>
  filasDe('select count(*)::text as filas from core.registro_de_eventos where empresa_id = $1 and nombre = $2', [
    e.cuenta.empresaId,
    nombre,
  ]);

const contar = (tabla: string) =>
  filasDe(`select count(*)::text as filas from ${tabla} where empresa_id = $1`, [e.cuenta.empresaId]);

const solicitudDeDeterioro = () => ({
  articuloId: e.articuloId,
  fecha: '2026-07-31',
  cantidadEvaluada: '150',
  valorNetoRealizableUnitario: '1.500000',
  monto: null,
  clase: null,
  motivo: 'Producto con baja rotación',
});

beforeAll(async () => {
  e = await prepararKardex(entorno, 'eventosentx');
  const sesion = await e.cuenta.propietario.get('/api/sesion');
  operador = {
    usuarioId: sesion.cuerpo.usuario.id,
    cuentaId: e.cuenta.cuentaId,
    empresaId: e.cuenta.empresaId,
    esSuperacceso: false,
  };
  const compra = await entrada(e.cuenta.propietario, {
    bodegaId: e.bodegaId,
    fecha: '2026-07-01',
    renglones: [{ articuloId: e.articuloId, cantidad: '150', costoTotal: '300.00' }],
  });
  expect(compra.estado, JSON.stringify(compra.cuerpo)).toBe(201);
});

describe('deterioros', () => {
  it('si la publicación falla no se guarda nada; al confirmar el evento queda en el registro', async () => {
    const fallido = { ...dependenciasDeDeterioros(), publicadorEventos: new PublicadorQueFalla() };

    await expect(new RegistrarDeterioro(fallido).ejecutar(operador, solicitudDeDeterioro(), VISTA)).rejects.toThrow(
      'La publicación falló',
    );
    expect(await contar('inventarios.deterioros')).toBe(0);
    expect(await enElRegistro('inventarios.deterioro_registrado')).toBe(0);

    const dependencias = dependenciasDeDeterioros();
    const creado = await new RegistrarDeterioro(dependencias).ejecutar(operador, solicitudDeDeterioro(), VISTA);
    expect(await enElRegistro('inventarios.deterioro_registrado')).toBe(1);

    await expect(
      new AnularDeterioro(fallido).ejecutar(operador, { deterioroId: creado.id, motivo: 'Error' }, VISTA),
    ).rejects.toThrow('La publicación falló');
    const [fila] = await comoPropietario<{ estado: string }>(
      'select estado from inventarios.deterioros where id = $1',
      [creado.id],
    );
    expect(fila!.estado).toBe('vigente');

    await new AnularDeterioro(dependencias).ejecutar(
      operador,
      { deterioroId: creado.id, motivo: 'Se registró por error' },
      VISTA,
    );
    expect(await enElRegistro('inventarios.deterioro_anulado')).toBe(1);
  });
});

describe('cierres', () => {
  it('si la publicación falla no se cierra ni se reabre el mes; al confirmar quedan los eventos', async () => {
    const fallido = { ...dependenciasDeCierres(), publicadorEventos: new PublicadorQueFalla() };

    await expect(new CerrarMes(fallido).ejecutar(operador, { periodo: '2026-07-01', vista: VISTA })).rejects.toThrow(
      'La publicación falló',
    );
    expect(await enElRegistro('inventarios.mes_cerrado')).toBe(0);

    const cierre = await cerrarMes(e.cuenta.propietario, '2026-07-01');
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(await enElRegistro('inventarios.mes_cerrado')).toBe(1);

    await expect(
      new ReabrirMes(fallido).ejecutar(operador, { periodo: '2026-07-01', motivo: 'Faltó una compra', vista: VISTA }),
    ).rejects.toThrow('La publicación falló');
    expect(await enElRegistro('inventarios.mes_reabierto')).toBe(0);

    const reabierto = await reabrirMes(e.cuenta.propietario, '2026-07-01');
    expect(reabierto.estado, JSON.stringify(reabierto.cuerpo)).toBe(200);
    expect(await enElRegistro('inventarios.mes_reabierto')).toBe(1);
  });
});
