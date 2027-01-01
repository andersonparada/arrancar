import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { crearBodega, prepararKardex, type EscenarioDeKardex } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { pdf } from './soporte/escenarios-de-estado-de-cuenta.js';

const MERMAS = '/api/inventarios/mermas';
const entorno = usarEntornoApi();
let e: EscenarioDeKardex;

beforeAll(async () => {
  e = await prepararKardex(entorno, 'mermasmargen');
});

const dictamen = (cambios: Record<string, unknown> = {}) => ({
  respaldo: 'dictamen',
  emisor: 'Ing. Ana López',
  tipoDeEmisor: 'profesional_independiente',
  esIndependiente: true,
  fechaDelDictamen: '2026-01-15',
  valeDesde: '2026-02-01',
  articulos: [{ articuloId: e.articuloId, porcentaje: '2' }],
  ...cambios,
});

const subir = async () => {
  const subido = await e.cuenta.propietario.subirImagen('POST', `${MERMAS}/dictamenes`, pdf('dictamen.pdf'));
  expect(subido.estado, JSON.stringify(subido.cuerpo)).toBe(201);
  return subido.cuerpo.archivoId as string;
};

describe('porcentajes de merma normal', () => {
  it('registra el dictamen, no deja traslaparlo, lo abre y lo anula con rastro', async () => {
    const { propietario } = e.cuenta;
    const archivoId = await subir();
    const creado = await propietario.post(MERMAS, dictamen({ archivoId }));
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(creado.cuerpo).toMatchObject({ valeHasta: '2027-01-31', finPuestoPorLaEmpresa: true, avisos: [] });
    expect(creado.cuerpo.articulos).toMatchObject([{ porcentaje: '2.000', bodegaId: null }]);

    const otro = await propietario.post(MERMAS, dictamen({ archivoId }));
    expect(otro.cuerpo.error.codigo).toBe('margen_de_merma_traslapado');
    const ruta = `${MERMAS}/${creado.cuerpo.id}`;
    expect((await propietario.get(`${ruta}/dictamen`)).estado).toBe(200);

    const anulado = await propietario.post(`${ruta}/anular`, { motivo: 'El porcentaje estaba mal' });
    expect(anulado.cuerpo).toMatchObject({ estado: 'anulado', motivoDeAnulacion: 'El porcentaje estaba mal' });
    expect((await propietario.post(`${ruta}/anular`, { motivo: 'otra vez' })).estado).toBeGreaterThanOrEqual(400);
    // Anulado deja libre el período, y el mismo archivo sirve de nuevo.
    expect((await propietario.post(MERMAS, dictamen({ archivoId }))).estado).toBe(201);
    expect((await propietario.get(MERMAS)).cuerpo).toHaveLength(2);
  });

  it('el de control avisa que la empresa necesita dictamen', async () => {
    const control = { respaldo: 'control', valeDesde: '2028-01-01', valeHasta: '2028-12-31' };
    const creado = await e.cuenta.propietario.post(MERMAS, dictamen(control));
    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(creado.cuerpo).toMatchObject({ emisor: null, archivoId: null, estado: 'por_empezar' });
    expect(creado.cuerpo.avisos).toHaveLength(1);
  });

  it('avisa sin impedirlo de un porcentaje muy alto y de un dictamen posterior a su vigencia', async () => {
    const fechas = { valeDesde: '2030-01-01', fechaDelDictamen: '2030-02-01' };
    const articulos = [{ articuloId: e.articuloId, porcentaje: '25' }];
    const creado = await e.cuenta.propietario.post(
      MERMAS,
      dictamen({ ...fechas, articulos, archivoId: await subir() }),
    );

    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(creado.cuerpo.avisos).toHaveLength(2);
    expect(creado.cuerpo.avisos.join(' ')).toMatch(/Más de 10 % de lo vendido no es común.*fecha posterior/);
  });

  it('el umbral del aviso es de la empresa: vacío no avisa nunca', async () => {
    const clave = 'inventarios.mermas.porcentaje_que_avisa';
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    const cambio = { nivel: 'empresa', valor: null, motivo: 'Producto que se seca' };
    expect((await entorno.soporte.put(`/api/configuracion/${clave}`, cambio)).estado).toBe(204);
    const articulos = [{ articuloId: e.articuloId, porcentaje: '90' }];
    const creado = await e.cuenta.propietario.post(
      MERMAS,
      dictamen({ respaldo: 'control', articulos, valeDesde: '2031-01-01' }),
    );

    expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    expect(creado.cuerpo.avisos.join(' ')).not.toContain('no es común');
  });

  it('su auditoría no se depura', async () => {
    const permanentes = await comoPropietario(
      `select recurso from core.recursos_de_auditoria_permanente where recurso = 'inventarios.mermas'`,
      [],
    );
    expect(permanentes).toHaveLength(1);
  });

  it('exige los permisos y ver todas las bodegas', async () => {
    const usuario = (nombres: string, permisos: string[]) =>
      crearUsuarioConPermisos(entorno, e.cuenta, { nombres, apellidos: 'Mermas', permisos });
    const sinBodegas = await usuario('Registra', ['inventarios.mermas.ver', 'inventarios.mermas.crear']);
    const sinNada = await usuario('Mira', ['inventarios.existencias.ver']);
    const bodegaId = await crearBodega(e.cuenta.propietario);
    const rechazado = await sinBodegas.post(
      MERMAS,
      dictamen({
        respaldo: 'control',
        valeDesde: '2029-01-01',
        articulos: [{ articuloId: e.articuloId, bodegaId, porcentaje: '1' }],
      }),
    );
    expect(rechazado.cuerpo.error.codigo).toBe('merma_sin_alcance_total');
    expect((await sinNada.get(MERMAS)).estado).toBe(403);
  });
});
