import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { rechazoDe } from './soporte/como-aplicacion.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import { auditadas } from './soporte/ayudantes-de-sanidad.js';

const RUTA = '/api/ganaderia/cierre';
const MOTIVO = 'Corregir un parto mal fechado';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let localidadId: string;
let otraLocalidadId: string;
let n = 0;

const animal = (cambios: Record<string, unknown> = {}) => ({
  arete: `CIE-${++n}`,
  especie: 'bovino',
  sexo: 'hembra',
  proposito: 'leche',
  categoria: 'vaca',
  fechaDeNacimiento: '2022-03-01',
  fechaDeAlta: '2026-09-01',
  localidadId,
  ...cambios,
});

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Cierre', usuario: 'propietariocierre', modulos });
  localidadId = await crearLocalidadDePrueba(cuenta.propietario, 'CIE-1');
  otraLocalidadId = await crearLocalidadDePrueba(cuenta.propietario, 'CIE-2');
});

describe('el cierre de Ganadería por API', () => {
  it('empieza abierto, cierra, reabre con motivo y deja el historial y la auditoría permanente', async () => {
    const inicial = await cuenta.propietario.get(RUTA);
    const cerrado = await cuenta.propietario.post(`${RUTA}/cerrar`, { fecha: '2026-06-30' });
    const reabierto = await cuenta.propietario.post(`${RUTA}/reabrir`, { fecha: '2026-03-31', motivo: MOTIVO });

    expect(inicial.cuerpo).toMatchObject({ cerradoHasta: null, historial: [] });
    // La pantalla no sugiere cerrar antes de esta fecha.
    expect(inicial.cuerpo).toHaveProperty('fechaDeInicio');
    expect(cerrado.cuerpo.cerradoHasta).toBe('2026-06-30');
    expect(reabierto.cuerpo).toMatchObject({
      cerradoHasta: '2026-03-31',
      historial: [
        { accion: 'reabrir', motivo: MOTIVO },
        { accion: 'cerrar', motivo: null },
      ],
    });
    const id = reabierto.cuerpo.historial[0].id as string;
    expect(await auditadas('ganaderia.periodos', 'reabrir', id)).toHaveLength(1);
    const permanente = await comoPropietario(
      `select 1 from core.recursos_de_auditoria_permanente where recurso = 'ganaderia.periodos'`,
      [],
    );
    expect(permanente).toHaveLength(1);
  });

  it('rechaza fechas futuras, cierres hacia atrás, reabrir hacia adelante y motivos cortos', async () => {
    await cuenta.propietario.post(`${RUTA}/cerrar`, { fecha: '2026-06-30' });

    const futura = await cuenta.propietario.post(`${RUTA}/cerrar`, { fecha: '2099-01-01' });
    const atras = await cuenta.propietario.post(`${RUTA}/cerrar`, { fecha: '2026-05-31' });
    const adelante = await cuenta.propietario.post(`${RUTA}/reabrir`, { fecha: '2026-07-31', motivo: MOTIVO });
    const corto = await cuenta.propietario.post(`${RUTA}/reabrir`, { fecha: '2026-03-31', motivo: 'corto' });

    expect(futura.cuerpo.error.codigo).toBe('fecha_de_cierre_invalida');
    expect(atras.cuerpo.error.codigo).toBe('fecha_de_cierre_invalida');
    expect(adelante.cuerpo.error.codigo).toBe('fecha_de_cierre_invalida');
    expect(corto.cuerpo.error.codigo).toBe('motivo_de_reapertura_invalido');
  });

  it('con el cierre vigente se rechazan las altas y los traslados entre fincas cerrados, no los posteriores ni los internos', async () => {
    const antiguo = (await cuenta.propietario.post('/api/ganaderia/animales', animal({ fechaDeAlta: '2026-07-10' })))
      .cuerpo.animal.id as string;
    await cuenta.propietario.post(`${RUTA}/cerrar`, { fecha: '2026-12-01' });

    const cerrada = await cuenta.propietario.post('/api/ganaderia/animales', animal({ fechaDeAlta: '2026-11-30' }));
    const entreFincas = await cuenta.propietario.post('/api/ganaderia/traslados', {
      fecha: '2026-11-30',
      animalIds: [antiguo],
      localidadDeDestinoId: otraLocalidadId,
    });
    const eliminar = await cuenta.propietario.delete(`/api/ganaderia/animales/${antiguo}`);
    const posterior = await cuenta.propietario.post('/api/ganaderia/animales', animal({ fechaDeAlta: '2026-12-02' }));

    expect(cerrada.estado).toBe(422);
    expect(cerrada.cuerpo.error.codigo).toBe('periodo_cerrado_en_ganaderia');
    expect(entreFincas.cuerpo.error.codigo).toBe('periodo_cerrado_en_ganaderia');
    expect(eliminar.cuerpo.error.codigo).toBe('periodo_cerrado_en_ganaderia');
    expect(posterior.estado).toBe(201);
  });

  it('cada acción pide su permiso: ver no basta para cerrar ni reabrir', async () => {
    const datos = { nombres: 'Vera', apellidos: 'Cierre', permisos: ['ganaderia.periodos.ver'] };
    const lector = await crearUsuarioConPermisos(entorno, cuenta, datos);
    const cerrador = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Cora',
      apellidos: 'Cierre',
      permisos: ['ganaderia.periodos.ver', 'ganaderia.periodos.cerrar'],
    });

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.post(`${RUTA}/cerrar`, { fecha: '2026-12-05' })).estado).toBe(403);
    expect((await cerrador.post(`${RUTA}/cerrar`, { fecha: '2026-12-05' })).estado).toBe(200);
    expect((await cerrador.post(`${RUTA}/reabrir`, { fecha: '2026-01-31', motivo: MOTIVO })).estado).toBe(403);
  });

  it('la aplicación solo agrega filas al historial: no las cambia ni las borra', async () => {
    const cambiar = await rechazoDe({}, `update ganaderia.cierres set cerrado_hasta = '2020-01-01'`);
    const borrar = await rechazoDe({}, `delete from ganaderia.cierres`);

    expect(cambiar?.codigo).toBe('42501');
    expect(borrar?.codigo).toBe('42501');
  });
});
