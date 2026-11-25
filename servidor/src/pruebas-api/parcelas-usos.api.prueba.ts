import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../configuracion.js';
import type { Operador } from '../modulos/core/compartido/aplicacion/operador.js';
import { ReglaDeNegocioInfringida } from '../modulos/core/compartido/dominio/errores.js';
import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import '../modulos/core/contratos/parcelas.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import { AVISO_DE_LICENCIA_DEL_INAB } from '../modulos/parcelas/dominio/avisos-de-uso.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';
import {
  RUTA_DE_PARCELAS as RUTA,
  crearLocalidadDePrueba,
  cuerpoDeMedicion,
  cuerpoDeParcela,
  tipoDeParcelaDePrueba,
} from './soporte/escenario-de-parcelas.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let base: { localidadId: string; tipoId: string };
let propietario: pg.Client;
let contador = 0;
const usosProtegidos = new Set<string>();
const superficiesProtegidas = new Set<string>();

class CicloAbierto extends ReglaDeNegocioInfringida {
  readonly codigo = 'ciclo_abierto';
}

const uso = (cambios: Record<string, unknown> = {}) => ({ uso: 'pastoreo', desde: '2026-01-01', ...cambios });
const abrir = (id: string, cuerpo: Record<string, unknown>, usuario: ClienteApi = cuenta.propietario) =>
  usuario.post(`${RUTA}/${id}/usos`, cuerpo);

const crear = async () => {
  contador += 1;
  const creada = await cuenta.propietario.post(
    RUTA,
    cuerpoDeParcela(base, { codigo: `U-${contador}`, nombre: `Con usos ${contador}` }),
  );
  return creada.cuerpo.id as string;
};

async function operadorDelPropietario(): Promise<Operador> {
  const { rows } = await propietario.query<{ id: string }>('select id from core.usuarios where usuario = $1', [
    cuenta.usuario,
  ]);
  return {
    usuarioId: rows[0]!.id,
    cuentaId: cuenta.cuentaId,
    empresaId: cuenta.empresaId,
    esSuperacceso: false,
    recursosAlcanceTotal: ['empresas.localidades'],
  };
}

beforeAll(async () => {
  cuenta = await darDeAltaCuenta(entorno, {
    nombre: 'Con usos',
    usuario: 'propietariousos',
    modulos: ['terceros', 'parcelas'],
  });
  base = {
    localidadId: await crearLocalidadDePrueba(cuenta.propietario, 'USO-1'),
    tipoId: await tipoDeParcelaDePrueba(cuenta.propietario),
  };
  propietario = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await propietario.connect();
  mediador.escuchar('parcelas', 'parcelas.uso_por_cerrar', async ({ usoId }) => {
    if (usosProtegidos.has(usoId)) throw new CicloAbierto('Hay un ciclo abierto en ese uso.');
  });
  mediador.escuchar('parcelas', 'parcelas.superficie_por_cambiar', async ({ parcelaId }) => {
    if (superficiesProtegidas.has(parcelaId)) throw new CicloAbierto('Hay más sembrado que esa superficie.');
  });
});

afterAll(async () => {
  usosProtegidos.clear();
  superficiesProtegidas.clear();
  await propietario.end();
});

describe('usos por API', () => {
  it('abrir uno nuevo cierra el vigente la víspera y la ficha trae la línea de tiempo', async () => {
    const id = await crear();

    const primero = await abrir(id, uso());
    const segundo = await abrir(id, uso({ uso: 'otro', detalle: 'Apiario', desde: '2026-03-01' }));
    const ficha = (await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo;

    expect([primero.estado, segundo.estado]).toEqual([201, 201]);
    expect(ficha.usos.map((u: Record<string, unknown>) => [u.uso, u.desde, u.hasta])).toEqual([
      ['otro', '2026-03-01', null],
      ['pastoreo', '2026-01-01', '2026-02-28'],
    ]);
  });

  it('desde un bosque avisa del INAB sin bloquear; el evento queda en el registro', async () => {
    const id = await crear();
    await abrir(id, uso({ uso: 'bosque' }));

    const cambio = await abrir(id, uso({ desde: '2026-06-01' }));
    const eventos = await propietario.query(
      "select datos from core.registro_de_eventos where nombre = 'parcelas.uso_cambiado' and datos->>'parcelaId' = $1 order by numero",
      [id],
    );

    expect(cambio.cuerpo.usos[0].avisos).toEqual([AVISO_DE_LICENCIA_DEL_INAB]);
    expect(eventos.rows.map(({ datos }) => [datos.usoAnterior, datos.usoNuevo])).toEqual([
      [null, 'bosque'],
      ['bosque', 'pastoreo'],
    ]);
    expect(eventos.rows[1]!.datos).toMatchObject({ localidadId: base.localidadId, desde: '2026-06-01' });
  });

  it('rechaza el traslape, «otro» sin detalle y las fechas invertidas', async () => {
    const id = await crear();
    await abrir(id, uso({ desde: '2026-03-01' }));

    const mismoDia = await abrir(id, uso({ uso: 'bosque', desde: '2026-03-01' }));
    const traslapado = await abrir(id, uso({ uso: 'bosque', desde: '2025-01-01', hasta: '2026-03-01' }));
    const sinDetalle = await abrir(id, uso({ uso: 'otro', desde: '2027-01-01' }));
    const invertido = await abrir(id, uso({ desde: '2027-05-01', hasta: '2027-04-01' }));

    expect([mismoDia, traslapado].map(({ cuerpo }) => cuerpo.error.codigo)).toEqual([
      'usos_traslapados',
      'usos_traslapados',
    ]);
    expect(sinDetalle.cuerpo.error.codigo).toBe('uso_otro_sin_detalle');
    expect(invertido.cuerpo.error.codigo).toBe('uso_con_fechas_invertidas');
  });

  it('cerrar fija el último día; corregirlo deja en la auditoría cómo estaba', async () => {
    const id = await crear();
    const usoId = (await abrir(id, uso())).cuerpo.usos[0].id;

    const cerrado = await cuenta.propietario.post(`/api/parcelas/usos/${usoId}/cerrar`, { hasta: '2026-06-30' });
    const corregido = await cuenta.propietario.post(`/api/parcelas/usos/${usoId}/cerrar`, { hasta: '2026-05-31' });
    const antes = await cuenta.propietario.post(`/api/parcelas/usos/${usoId}/cerrar`, { hasta: '2025-12-31' });
    const rastro = await propietario.query(
      "select anterior from core.auditoria where recurso = 'parcelas.usos' and registro_id = $1 and accion = 'corregir'",
      [usoId],
    );

    expect(cerrado.cuerpo.usos[0].hasta).toBe('2026-06-30');
    expect(corregido.cuerpo.usos[0].hasta).toBe('2026-05-31');
    expect(antes.cuerpo.error.codigo).toBe('uso_con_fechas_invertidas');
    expect(rastro.rows.map(({ anterior }) => anterior.hasta)).toEqual(['2026-06-30']);
  });

  it('eliminar deja rastro; la parcela con usos no se elimina, y sin ellos sí', async () => {
    const id = await crear();
    const usoId = (await abrir(id, uso())).cuerpo.usos[0].id;

    const conUsos = await cuenta.propietario.delete(`${RUTA}/${id}`);
    const eliminado = await cuenta.propietario.delete(`/api/parcelas/usos/${usoId}`);
    const otraVez = await cuenta.propietario.delete(`/api/parcelas/usos/${usoId}`);
    const rastro = await propietario.query(
      "select anterior from core.auditoria where recurso = 'parcelas.usos' and registro_id = $1 and accion = 'eliminar'",
      [usoId],
    );
    const sinUsos = await cuenta.propietario.delete(`${RUTA}/${id}`);

    expect(conUsos.cuerpo.error.codigo).toBe('parcela_con_registros');
    expect(eliminado.cuerpo.usos).toEqual([]);
    expect(otraVez.estado).toBe(404);
    expect(rastro.rows[0]!.anterior).toMatchObject({ id: usoId, uso: 'pastoreo' });
    expect(sinUsos.estado).toBe(204);
  });

  it('inactivar la parcela termina su uso vigente', async () => {
    const id = await crear();
    await abrir(id, uso());

    const inactivada = await cuenta.propietario.post(`${RUTA}/${id}/inactivar`, { fecha: '2026-09-30' });

    expect(inactivada.cuerpo.usos[0]).toMatchObject({ uso: 'pastoreo', hasta: '2026-09-30' });
  });
});

describe('usos y módulos de rubro', () => {
  it('un módulo de rubro puede impedir cerrar, reemplazar o eliminar el uso vigente', async () => {
    const id = await crear();
    const usoId = (await abrir(id, uso())).cuerpo.usos[0].id;
    usosProtegidos.add(usoId);

    const cerrar = await cuenta.propietario.post(`/api/parcelas/usos/${usoId}/cerrar`, { hasta: '2026-06-30' });
    const reemplazar = await abrir(id, uso({ uso: 'bosque', desde: '2026-07-01' }));
    const eliminar = await cuenta.propietario.delete(`/api/parcelas/usos/${usoId}`);
    const ficha = (await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo;
    usosProtegidos.delete(usoId);

    expect([cerrar, reemplazar, eliminar].map(({ cuerpo }) => cuerpo.error.codigo)).toEqual([
      'ciclo_abierto',
      'ciclo_abierto',
      'ciclo_abierto',
    ]);
    expect(ficha.usos).toHaveLength(1);
    expect(ficha.usos[0].hasta).toBeNull();
  });

  it('bajar la superficie útil se consulta; si el módulo de rubro la rechaza, la medición no queda', async () => {
    const id = await crear();
    await cuenta.propietario.post(`${RUTA}/${id}/mediciones`, cuerpoDeMedicion({ cantidadOriginal: '4' }));
    superficiesProtegidas.add(id);

    const baja = await cuenta.propietario.post(
      `${RUTA}/${id}/mediciones`,
      cuerpoDeMedicion({ vigenteDesde: '2026-06-01', cantidadOriginal: '2' }),
    );
    const sube = await cuenta.propietario.post(
      `${RUTA}/${id}/mediciones`,
      cuerpoDeMedicion({ vigenteDesde: '2026-06-02', cantidadOriginal: '9' }),
    );
    superficiesProtegidas.delete(id);
    const ficha = (await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo;

    expect(baja.cuerpo.error.codigo).toBe('ciclo_abierto');
    expect(sube.estado).toBe(201);
    expect(ficha.mediciones).toHaveLength(2);
  });

  it('la orden obtener_parcela_en_fecha dice el uso que regía y si estaba cedida', async () => {
    const id = await crear();
    await abrir(id, uso({ uso: 'otro', detalle: 'Café con sombra' }));
    await abrir(id, uso({ uso: 'cedida_a_terceros', desde: '2026-06-01' }));
    const operador = await operadorDelPropietario();
    const preguntar = (fecha: string) =>
      dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
        mediador.enviar(operador, 'parcelas.obtener_parcela_en_fecha', { parcelaId: id, fecha }),
      );

    const primero = await preguntar('2026-02-01');
    const cedida = await preguntar('2026-07-01');

    expect(primero).toMatchObject({ uso: 'otro', detalleDeUso: 'Café con sombra', cedidaATerceros: false });
    expect(cedida).toMatchObject({ uso: 'cedida_a_terceros', cedidaATerceros: true });
  });
});
