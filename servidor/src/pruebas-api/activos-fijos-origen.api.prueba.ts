/**
 * Las órdenes de Activos fijos para los módulos que le entregan activos (CU-0b): recibir el activo con su costo ya
 * disponible, anularlo, darlo de baja y decir la depreciación del mes; el bloqueo `activo_de_otro_modulo` desde Activos
 * fijos y las pruebas negativas del origen (S-7): módulo ajeno, otro registro, activo sin origen y otra empresa.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import '../modulos/core/contratos/activos-fijos-origen.contratos.js';
import type { NombreDeOrden, OrdenesEntreModulos } from '../modulos/core/contratos/mediador.contratos.js';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { claseDe, crearUbicaciones, datosDeActivo } from './soporte/escenario-de-activos.js';
import { fijarFechaDeInicio, SALDOS } from './soporte/escenario-de-saldos-de-activos.js';

const ACTIVOS = '/api/activos-fijos/activos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let ajena: CuentaDePrueba;
let localidadId: string;
const capitalizados: Array<Record<string, unknown>> = [];

async function operadorDe(de: CuentaDePrueba): Promise<Operador> {
  const [fila] = await comoPropietario<{ id: string }>('select id from core.usuarios where usuario = $1', [de.usuario]);
  return {
    ...{ usuarioId: fila!.id, cuentaId: de.cuentaId, empresaId: de.empresaId, esSuperacceso: false },
    recursosAlcanceTotal: ['empresas.localidades'],
  };
}

/** Manda la orden como lo hace otro módulo: dentro de la transacción de la empresa del operador. */
async function enviar<N extends NombreDeOrden>(orden: N, datos: OrdenesEntreModulos[N]['datos'], de = cuenta) {
  const operador = await operadorDe(de);
  return dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () => mediador.enviar(operador, orden, datos));
}

const plantacion = (cambios: Record<string, unknown> = {}) => ({
  modulo: 'cultivos',
  origenId: randomUUID(),
  claseIncisoFiscal: 'plantaciones',
  descripcion: 'Plantación de café, lote 1',
  fechaDisponible: '2026-09-10',
  costoCentavos: 15000000,
  localidadId,
  ...cambios,
});

async function recibir(cambios: Record<string, unknown> = {}) {
  const datos = plantacion(cambios);
  const { activoId } = await enviar('activos-fijos.recibir_activo_de_origen', datos);
  return { ...datos, activoId };
}

const ficha = async (id: string) => (await cuenta.propietario.get(`${ACTIVOS}/${id}`)).cuerpo;
const enActivo = (id: string, sql: string) =>
  comoPropietario<Record<string, any>>(`select ${sql} from activos_fijos.activos where id = $1`, [id]);

beforeAll(async () => {
  busEventos.suscribir('activos-fijos.activo_capitalizado', (datos) => {
    capitalizados.push(datos);
  });
  const modulos = ['terceros', 'libro-de-compras', 'activos-fijos'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Origen', usuario: 'propietarioorigen', modulos });
  ajena = await darDeAltaCuenta(entorno, { nombre: 'Origen ajena', usuario: 'propietarioorigenajeno', modulos });
  localidadId = (await crearUbicaciones(cuenta)).localidadId;
});

describe('recibir_activo_de_origen', () => {
  it('da de alta el activo disponible, con su costo, sus tramos y el origen; publica el evento con el módulo', async () => {
    const p = await recibir();

    const activo = await ficha(p.activoId);
    const [fila] = await enActivo(p.activoId, 'modulo_de_origen, origen_id');
    const costos = await comoPropietario<{ origen: string; monto: string }>(
      'select origen, monto from activos_fijos.costos where activo_id = $1',
      [p.activoId],
    );
    const eventos = capitalizados.filter((datos) => datos.activoId === p.activoId);

    expect(activo).toMatchObject({ estado: 'en_uso', costo: '150000.00', porcentajeFiscal: '15.00', localidadId });
    expect(activo.tramos).toHaveLength(2);
    expect(activo).toMatchObject({ moduloDeOrigen: 'cultivos', origenId: p.origenId });
    expect(fila).toEqual({ modulo_de_origen: 'cultivos', origen_id: p.origenId });
    expect(costos).toEqual([{ origen: 'de_otro_modulo', monto: '150000.00' }]);
    expect(eventos).toHaveLength(1);
    expect(eventos[0]).toMatchObject({
      moduloDeOrigen: 'cultivos',
      origenId: p.origenId,
      incisoFiscal: 'plantaciones',
    });
  });

  it('es idempotente: con el mismo módulo y origen responde el activo que ya existe', async () => {
    const p = await recibir();

    const otra = await enviar('activos-fijos.recibir_activo_de_origen', p);
    const cuantos = await comoPropietario<{ n: string }>(
      'select count(*) as n from activos_fijos.activos where origen_id = $1',
      [p.origenId],
    );

    expect(otra.activoId).toBe(p.activoId);
    expect(cuantos[0]!.n).toBe('1');
  });

  it('rechaza lo que no vale: fecha futura, tipo desconocido, costo en cero y localidad inexistente', async () => {
    const intento = (cambios: Record<string, unknown>) => recibir(cambios);

    await expect(intento({ fechaDisponible: '2999-01-01' })).rejects.toMatchObject({ codigo: 'activo_invalido' });
    await expect(intento({ claseIncisoFiscal: 'ganado' })).rejects.toMatchObject({ codigo: 'activo_invalido' });
    await expect(intento({ costoCentavos: 0 })).rejects.toMatchObject({ codigo: 'costo_invalido' });
    await expect(intento({ localidadId: randomUUID() })).rejects.toMatchObject({ codigo: 'no_encontrado' });
  });
});

describe('anular_activo_de_origen y dar_de_baja: solo con el origen exacto', () => {
  it('anular borra el activo con su costo y deja la auditoría con cómo estaba; se puede volver a entregar', async () => {
    const p = await recibir();

    const anulado = await enviar('activos-fijos.anular_activo_de_origen', { ...p, motivo: 'Se capturó mal' });
    const rastro = await comoPropietario<{ anterior: { costos: unknown[] }; motivo: string }>(
      "select anterior, motivo from core.auditoria where recurso = 'activos-fijos.activos' and accion = 'anular' and registro_id = $1",
      [p.activoId],
    );
    const otra = await enviar('activos-fijos.recibir_activo_de_origen', p);

    expect(anulado).toEqual({ activoId: p.activoId });
    expect((await cuenta.propietario.get(`${ACTIVOS}/${p.activoId}`)).estado).toBe(404);
    expect(rastro).toHaveLength(1);
    expect(rastro[0]).toMatchObject({ motivo: 'Se capturó mal', anterior: { codigo: expect.any(String) } });
    expect(rastro[0]!.anterior).toMatchObject({ moduloDeOrigen: 'cultivos', origenId: p.origenId });
    expect(rastro[0]!.anterior.costos).toHaveLength(1);
    expect(otra.activoId).not.toBe(p.activoId);
  });

  it('anular y dar de baja dicen «no encontrado» con otro módulo, otro registro, un activo propio o de otra empresa', async () => {
    const p = await recibir();
    const propio = (await cuenta.propietario.post(ACTIVOS, datosDeActivo(await claseDe(cuenta, 'Vehículos')))).cuerpo;
    const baja = { fecha: '2026-10-01', causa: 'destruccion', descripcion: 'Plaga', autorizadaPor: 'Gerencia' };
    const intentos = [
      { modulo: 'ganaderia', origenId: p.origenId },
      { modulo: 'cultivos', origenId: randomUUID() },
      { modulo: 'cultivos', origenId: propio.id },
      { modulo: 'activos-fijos', origenId: propio.id },
    ];

    for (const intento of intentos) {
      const anular = enviar('activos-fijos.anular_activo_de_origen', { ...intento, motivo: 'x' });
      await expect(anular).rejects.toMatchObject({ codigo: 'no_encontrado' });
      const dar = enviar('activos-fijos.dar_de_baja', { ...intento, ...baja });
      await expect(dar).rejects.toMatchObject({ codigo: 'no_encontrado' });
    }
    const deOtraEmpresa = enviar('activos-fijos.anular_activo_de_origen', { ...p, motivo: 'x' }, ajena);
    await expect(deOtraEmpresa).rejects.toMatchObject({ codigo: 'no_encontrado' });
    expect((await ficha(p.activoId)).estado).toBe('en_uso');
  });

  it('dar de baja deja el activo dado de baja con su acta; la venta y una causa inventada se rechazan', async () => {
    const p = await recibir();
    const baja = { ...p, fecha: '2026-10-15', descripcion: 'Renovación', autorizadaPor: 'Gerencia' };

    await expect(enviar('activos-fijos.dar_de_baja', { ...baja, causa: 'venta' })).rejects.toMatchObject({
      codigo: 'baja_invalida',
    });
    await expect(enviar('activos-fijos.dar_de_baja', { ...baja, causa: 'regalo' })).rejects.toMatchObject({
      codigo: 'baja_invalida',
    });
    const dada = await enviar('activos-fijos.dar_de_baja', { ...baja, causa: 'destruccion' });

    expect(dada.activoId).toBe(p.activoId);
    expect(await ficha(p.activoId)).toMatchObject({ estado: 'dado_de_baja', fechaDeBaja: '2026-10-15' });
    const anularDesdeAqui = await cuenta.propietario.post(`/api/activos-fijos/bajas/${dada.bajaId}/anular`, {
      motivo: 'Me equivoqué',
    });
    expect(anularDesdeAqui.cuerpo.error.codigo).toBe('activo_de_otro_modulo');
  });
});

describe('lo que Activos fijos no hace con un activo de otro módulo', () => {
  it('no lo elimina, no lo devuelve a construcción, no le suma costos ni mejoras y no lo da de baja', async () => {
    const { activoId: id } = await recibir();
    const codigos = async (peticion: Promise<{ cuerpo: any }>) => (await peticion).cuerpo.error?.codigo;

    const cuerpos = [
      cuenta.propietario.delete(`${ACTIVOS}/${id}`),
      cuenta.propietario.post(`${ACTIVOS}/${id}/quitar-de-uso`),
      cuenta.propietario.post(`${ACTIVOS}/${id}/costos`, {
        ...{
          contrapartida: 'compra_sin_factura',
          claseDeCosto: 'otro',
          fecha: '2026-09-20',
          monto: '10.00',
          documentoDeSoporte: 'Recibo 1',
        },
      }),
      cuenta.propietario.post('/api/activos-fijos/mejoras', {
        ...{ activoId: id, clase: 'mejora', fecha: '2026-09-20', descripcion: 'Riego', lineas: [] },
        costosManuales: [
          { contrapartida: 'compra_sin_factura', claseDeCosto: 'otro', monto: '10.00', documentoDeSoporte: 'Recibo 2' },
        ],
      }),
      cuenta.propietario.post('/api/activos-fijos/bajas', {
        ...{ activoId: id, fecha: '2026-10-01', causa: 'destruccion', descripcion: 'Plaga' },
        ...{ autorizadaPor: 'Gerencia', destinoDelBien: null, numeroDeDenuncia: null, inventarioId: null, venta: null },
      }),
    ];

    for (const peticion of cuerpos) expect(await codigos(peticion)).toBe('activo_de_otro_modulo');
    expect((await ficha(id)).estado).toBe('en_uso');
  });
});

describe('los eventos esperan a que se confirme la transacción de quien manda la orden', () => {
  it('con la transacción deshecha no se publica ni activo_capitalizado ni activo_dado_de_baja', async () => {
    const bajas: Array<Record<string, unknown>> = [];
    busEventos.suscribir('activos-fijos.activo_dado_de_baja', (datos) => {
      bajas.push(datos);
    });
    const antes = capitalizados.length;
    const datos = plantacion();
    const operador = await operadorDe(cuenta);
    const { unidadDeTrabajo } = dependenciasCompartidas();
    const deshecha = unidadDeTrabajo.ejecutar(operador, async () => {
      await mediador.enviar(operador, 'activos-fijos.recibir_activo_de_origen', datos);
      await mediador.enviar(operador, 'activos-fijos.dar_de_baja', {
        ...datos,
        causa: 'destruccion',
        fecha: '2026-10-15',
        descripcion: 'Renovación',
        autorizadaPor: 'Gerencia',
      });
      throw new Error('falla posterior de quien manda');
    });

    await expect(deshecha).rejects.toThrow('falla posterior');
    expect(capitalizados).toHaveLength(antes);
    expect(bajas).toEqual([]);
  });
});

describe('depreciacion_del_mes y el cierre', () => {
  it('sin el mes cerrado responde cerrada: false y cero; cerrado, lo que depreció; anular exige libros sin usar', async () => {
    const p = await recibir();
    const mes = (await cuenta.propietario.get('/api/activos-fijos/depreciacion')).cuerpo.siguienteMes as string;
    const pedir = () => enviar('activos-fijos.depreciacion_del_mes', { mes, activoIds: [p.activoId] });

    const antes = await pedir();
    const revision = await cuenta.propietario.get(`/api/activos-fijos/depreciacion/${mes}/revision`);
    const cierre = await cuenta.propietario.post(`/api/activos-fijos/depreciacion/${mes}/cerrar`, {
      huella: revision.cuerpo.huella,
    });
    const despues = await pedir();
    const deLaLocalidad = await enviar('activos-fijos.depreciacion_del_mes', { mes, localidadId });

    expect(antes).toEqual([
      { activoId: p.activoId, claseIncisoFiscal: 'plantaciones', localidadId, montoCentavos: 0, cerrada: false },
    ]);
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);
    expect(despues[0]).toMatchObject({ activoId: p.activoId, cerrada: true, localidadId });
    expect(despues[0]!.montoCentavos).toBeGreaterThan(0);
    expect(deLaLocalidad.map((fila) => fila.activoId)).toContain(p.activoId);
    const sinMes = enviar('activos-fijos.depreciacion_del_mes', { mes: '2026-09-15' });
    await expect(sinMes).rejects.toMatchObject({ codigo: 'activo_invalido' });
    const anular = enviar('activos-fijos.anular_activo_de_origen', { ...p, motivo: 'Tarde' });
    await expect(anular).rejects.toMatchObject({ codigo: 'activo_con_libros_usados' });
  });
});

describe('la carga de saldos iniciales no toca un activo de otro módulo', () => {
  it('con la carga abierta, eliminar el saldo inicial de un activo recibido responde activo_de_otro_modulo', async () => {
    const { localidadId: localidadAjena } = await crearUbicaciones(ajena);
    expect((await fijarFechaDeInicio(ajena, '2026-09-01')).estado).toBe(200);
    const datos = plantacion({ localidadId: localidadAjena });
    const { activoId } = await enviar('activos-fijos.recibir_activo_de_origen', datos, ajena);

    const intento = await ajena.propietario.delete(`${SALDOS}/${activoId}`);

    expect(intento.cuerpo.error?.codigo).toBe('activo_de_otro_modulo');
    expect((await ajena.propietario.get(`${ACTIVOS}/${activoId}`)).estado).toBe(200);
  });
});
