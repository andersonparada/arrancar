/**
 * Asignaciones de costos (CU-5) y la seguridad: `costos.ver` y el `.ver` del módulo dueño (S-2), los módulos apagados
 * (`requiere_*`), los avisos del libro y de Bancos con un operador que no ve la localidad del ciclo (S-1) y el
 * aislamiento entre cuentas.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import '../modulos/core/contratos/bancos.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_ASIGNACIONES as RUTA,
  RUTA_POR_ASIGNAR,
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  nuevoCicloDe,
  propietarioDe,
  registrarEgreso,
  registrarFactura,
  type EscenarioDeAsignaciones,
} from './soporte/escenario-de-asignaciones.js';
import { instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const ASIGNACIONES = ['ver', 'crear', 'anular'].map((accion) => `cultivos.asignaciones.${accion}`);
let e: EscenarioDeAsignaciones;
let ajena: EscenarioDeAsignaciones;
let sinModulos: CuentaDePrueba;
let sinCostos: ClienteApi;
let sinLibro: ClienteApi;
let sinAsignar: ClienteApi;
let sinLaLocalidad: ClienteApi;

const propietario = () => propietarioDe(e);
const deLinea = (lineaId: string, cicloId: string, monto = '10') =>
  cuerpoDeAsignacion(e, { origen: 'linea_de_compra', origenId: lineaId, cicloId, monto });

async function usuario(nombres: string, permisos: string[]): Promise<ClienteApi> {
  return crearUsuarioConPermisos(entorno, e.siembras.cuenta, { nombres, apellidos: 'Deprueba', permisos });
}

beforeAll(async () => {
  instalarDestinoFalso();
  e = await armarEscenarioDeAsignaciones(entorno, 'asignacionespermisos');
  ajena = await armarEscenarioDeAsignaciones(entorno, 'asignacionesajena');
  sinModulos = await darDeAltaCuenta(entorno, {
    nombre: 'Sin libro ni bancos',
    usuario: 'asignacionessinmodulos',
    modulos: ['terceros', 'inventarios', 'parcelas', 'cultivos'],
  });
  const dueno = ['libro-de-compras.documentos.ver', 'bancos.movimientos.ver'];
  sinCostos = await usuario('Sincostos', [...ASIGNACIONES, ...dueno]);
  sinLibro = await usuario('Sinlibro', [...ASIGNACIONES, 'cultivos.costos.ver', 'bancos.movimientos.ver']);
  sinAsignar = await usuario('Sinasignar', ['cultivos.ciclos.ver', 'cultivos.costos.ver', ...dueno]);
  sinLaLocalidad = await usuario('Sinlocalidad', [
    ...ASIGNACIONES,
    'cultivos.costos.ver',
    'libro-de-compras.documentos.ver',
    'libro-de-compras.documentos.anular',
  ]);
});

afterAll(() => vi.restoreAllMocks());

describe('permisos de la bandeja y de las asignaciones', () => {
  it('sin cultivos.costos.ver todo es 403: bandeja, lista, ficha, asignar y anular', async () => {
    const cicloId = await nuevoCicloDe(e);
    const { lineaId } = await registrarFactura(e);
    const creada = await propietario().post(RUTA, deLinea(lineaId, cicloId));

    const respuestas = await Promise.all([
      sinCostos.get(RUTA_POR_ASIGNAR),
      sinCostos.get(RUTA),
      sinCostos.get(`${RUTA}/${creada.cuerpo.id}`),
      sinCostos.post(RUTA, deLinea(lineaId, cicloId)),
      sinCostos.post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'x' }),
    ]);

    expect(respuestas.map((r) => r.estado)).toEqual([403, 403, 403, 403, 403]);
    expect(respuestas.map((r) => r.cuerpo.error.codigo)).toEqual(Array(5).fill('sin_permiso_de_costos'));
  });

  it('sin el permiso de la ruta responde 403 aunque vea costos', async () => {
    const respuesta = await sinAsignar.get(RUTA_POR_ASIGNAR);

    expect(respuesta.estado).toBe(403);
    expect(respuesta.cuerpo.error.codigo).toBe('sin_permiso');
  });

  it('sin el .ver del Libro de compras la bandeja no lo ofrece y asignar de ahí es sin_permiso_del_origen', async () => {
    await registrarFactura(e);
    const movimientoId = await registrarEgreso(e, '50.00');
    const { lineaId } = await registrarFactura(e);

    const bandeja = await sinLibro.get(RUTA_POR_ASIGNAR);
    const asignar = await sinLibro.post(RUTA, deLinea(lineaId, crypto.randomUUID()));

    expect(bandeja.estado).toBe(200);
    expect(bandeja.cuerpo.ofrece).toEqual({ libro: false, bancos: true });
    expect(bandeja.cuerpo.lineas).toEqual([]);
    expect(bandeja.cuerpo.movimientos.map((m: { movimientoId: string }) => m.movimientoId)).toContain(movimientoId);
    expect(asignar.estado).toBe(403);
    expect(asignar.cuerpo.error.codigo).toBe('sin_permiso_del_origen');
  });
});

describe('módulos apagados', () => {
  it('sin Libro de compras ni Bancos la bandeja viene vacía y asignar responde requiere_*', async () => {
    const dueno = sinModulos.propietario;
    const bandeja = await dueno.get(RUTA_POR_ASIGNAR);
    const deCompra = await dueno.post(RUTA, deLinea(crypto.randomUUID(), crypto.randomUUID()));
    const deBancos = await dueno.post(RUTA, {
      ...deLinea(crypto.randomUUID(), crypto.randomUUID()),
      origen: 'movimiento_bancario',
    });

    expect(bandeja.cuerpo).toMatchObject({ lineas: [], movimientos: [], ofrece: { libro: false, bancos: false } });
    expect(deCompra.estado).toBe(422);
    expect(deCompra.cuerpo.error.codigo).toBe('requiere_libro_de_compras');
    expect(deBancos.cuerpo.error.codigo).toBe('requiere_bancos');
  });
});

describe('avisos con un operador que no ve la localidad del ciclo (S-1)', () => {
  it('quien anula la factura no ve la asignación pero el libro la rechaza sin decir el ciclo', async () => {
    const cicloId = await nuevoCicloDe(e);
    const { documentoId, lineaId } = await registrarFactura(e);
    await propietario().post(RUTA, deLinea(lineaId, cicloId, '100'));

    const veAsignaciones = await sinLaLocalidad.get(RUTA);
    const rechazo = await sinLaLocalidad.post(`/api/libro-de-compras/documentos/${documentoId}/anular`, {
      causa: 'error_de_captura',
      motivo: 'Se registró por error',
    });

    expect(veAsignaciones.cuerpo).toEqual([]);
    expect(rechazo.estado).toBe(422);
    expect(rechazo.cuerpo.error.codigo).toBe('documento_con_asignaciones');
    expect(JSON.stringify(rechazo.cuerpo)).not.toMatch(/ASG-|localidad|100\.00/);
  });

  it('el aviso de Bancos cuenta con la función de la base, sin la RLS de la localidad del operador', async () => {
    const cicloId = await nuevoCicloDe(e);
    const movimientoId = await registrarEgreso(e, '80.00');
    await propietario().post(RUTA, { ...deLinea(movimientoId, cicloId, '80'), origen: 'movimiento_bancario' });
    const operador = await operadorDe('Sinlocalidad');
    const avisar = (cambio: 'anular' | 'eliminar' | 'desmarcar') =>
      mediador.avisar(operador, 'bancos.movimiento_por_cambiar', {
        movimientoId,
        moduloDeOrigen: null,
        documentoDeOrigenId: null,
        cambio,
        formaDeAnulacion: null,
        motivo: null,
        fecha: null,
      });

    await expect(avisar('anular')).rejects.toMatchObject({ codigo: 'movimiento_con_asignaciones' });
    await expect(avisar('eliminar')).rejects.toMatchObject({ codigo: 'movimiento_con_asignaciones' });
    await expect(avisar('desmarcar')).resolves.toBeUndefined();
  });
});

describe('cambios del movimiento desde las rutas reales de Bancos', () => {
  it('con costos asignados no se anula, corrige, reclasifica ni elimina; liberado, sí se anula', async () => {
    const cicloId = await nuevoCicloDe(e);
    const movimientoId = await registrarEgreso(e, '80.00');
    const asignada = await propietario().post(RUTA, {
      ...deLinea(movimientoId, cicloId, '80'),
      origen: 'movimiento_bancario',
    });
    expect(asignada.estado, JSON.stringify(asignada.cuerpo)).toBe(201);
    const otro = await propietario().post('/api/bancos/conceptos', {
      nombre: 'Otro concepto',
      aplicaA: 'debito',
      actividadDeFlujo: 'operacion',
      grupoDeFlujo: null,
      esCargoBancario: false,
      pideDatosDeIntereses: false,
      admiteFactura: false,
      activo: true,
    });
    const nota = `/api/bancos/notas/${movimientoId}`;
    const corregida = {
      tipo: 'debito',
      fecha: '2026-02-10',
      monto: '50.00',
      referencia: 'Flete',
      beneficiario: 'Transportista',
      observaciones: null,
      cuentaBancariaId: e.cuentaBancariaId,
      conceptoId: e.conceptoBancarioId,
    };

    const rechazos = [
      await propietario().post(`${nota}/anular`, { motivo: 'Prueba' }),
      await propietario().put(nota, corregida),
      await propietario().post('/api/bancos/notas/reclasificar', {
        movimientoIds: [movimientoId],
        conceptoId: otro.cuerpo.id,
      }),
      await propietario().delete(nota, { motivo: 'Prueba' }),
    ];

    for (const r of rechazos) {
      expect(r.estado, JSON.stringify(r.cuerpo)).toBe(422);
      expect(r.cuerpo.error.codigo).toBe('movimiento_con_asignaciones');
    }
    const anulacion = await propietario().post(`${RUTA}/${asignada.cuerpo.id}/anular`, { motivo: 'Se libera' });
    expect(anulacion.estado, JSON.stringify(anulacion.cuerpo)).toBeLessThan(300);
    const liberada = await propietario().post(`${nota}/anular`, { motivo: 'Ya sin asignaciones' });
    expect(liberada.estado, JSON.stringify(liberada.cuerpo)).toBeLessThan(300);
  });
});

async function operadorDe(nombres: string): Promise<Operador> {
  const [fila] = await comoPropietario<{ id: string }>('select id from core.usuarios where nombres = $1', [nombres]);
  const { cuentaId, empresaId } = e.siembras.cuenta;
  return { usuarioId: fila!.id, cuentaId, empresaId, esSuperacceso: false };
}

describe('aislamiento entre cuentas', () => {
  it('otra cuenta no ve las asignaciones ni las puede anular', async () => {
    const cicloId = await nuevoCicloDe(e);
    const { lineaId } = await registrarFactura(e);
    const creada = await propietario().post(RUTA, deLinea(lineaId, cicloId, '20'));

    const lista = await propietarioDe(ajena).get(RUTA);
    const ficha = await propietarioDe(ajena).get(`${RUTA}/${creada.cuerpo.id}`);
    const anular = await propietarioDe(ajena).post(`${RUTA}/${creada.cuerpo.id}/anular`, { motivo: 'x' });

    expect(lista.cuerpo).toEqual([]);
    expect([ficha.estado, anular.estado]).toEqual([404, 404]);
  });

  it('no se asigna una línea ni un ciclo de otra cuenta', async () => {
    const cicloDeLaAjena = await nuevoCicloDe(ajena);
    const { lineaId } = await registrarFactura(ajena);
    const cicloPropio = await nuevoCicloDe(e);

    const linea = await propietario().post(RUTA, deLinea(lineaId, cicloPropio));
    const ciclo = await propietario().post(RUTA, deLinea((await registrarFactura(e)).lineaId, cicloDeLaAjena));

    expect([linea.estado, ciclo.estado]).toEqual([404, 404]);
  });
});
