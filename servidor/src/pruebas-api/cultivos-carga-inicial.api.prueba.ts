/** Carga inicial de Cultivos (CU-9): costo acumulado al corte, permisos, y lo que responde a Contabilidad y a Empresas. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarEscenarioDeSiembras, type EscenarioDeSiembras } from './soporte/escenario-de-ciclos.js';
import {
  CORTE,
  INICIO,
  RUTA_DE_CICLOS,
  crearCicloDeMaiz,
  crearPlantacion,
  crearRubro,
  fijarInicio,
  mediador,
  preguntarACultivos,
  rutaDeSaldo,
} from './soporte/escenario-de-carga-inicial-de-cultivos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeSiembras;
let propietario: ClienteApi;
let rubroA = '';
let rubroB = '';
let cicloId = '';

const saldo = (cambios: Record<string, unknown> = {}) => ({
  fechaDeCorte: CORTE,
  renglones: [{ rubroId: rubroA, monto: '1500.50' }],
  ...cambios,
});
const filasDelAuxiliar = async (id: string) =>
  ((await propietario.get(`${RUTA_DE_CICLOS}/${id}/costos`)).cuerpo.filas as Array<Record<string, any>>).map((f) => ({
    origen: f.origen,
    fecha: f.fecha,
    monto: f.monto,
  }));

beforeAll(async () => {
  e = await armarEscenarioDeSiembras(entorno, 'cargainicialcultivos');
  propietario = e.cuenta.propietario;
  rubroA = await crearRubro(e);
  rubroB = await crearRubro(e);
  cicloId = await crearCicloDeMaiz(e);
});

describe('cargar el costo acumulado de un ciclo', () => {
  it('sin fecha de inicio de la empresa no se carga nada', async () => {
    const respuesta = await propietario.post(rutaDeSaldo(cicloId), saldo());

    expect(respuesta.estado).toBe(422);
    expect(respuesta.cuerpo.error.codigo).toBe('saldo_inicial_sin_fecha_de_inicio');
  });

  it('el corte debe ser anterior a la fecha de inicio', async () => {
    await fijarInicio(e);

    const respuesta = await propietario.post(rutaDeSaldo(cicloId), saldo({ fechaDeCorte: INICIO }));

    expect(respuesta.estado).toBe(400);
    expect(respuesta.cuerpo.error.codigo).toBe('saldo_inicial_invalido');
  });

  it('guarda una fila por rubro con la fecha de corte, pasa el ciclo a en curso y deja rastro', async () => {
    const respuesta = await propietario.post(
      rutaDeSaldo(cicloId),
      saldo({
        renglones: [
          { rubroId: rubroA, monto: '1500.50' },
          { rubroId: rubroB, monto: '99.50' },
        ],
      }),
    );
    const ciclo = (await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}`)).cuerpo;
    const auditoria = await comoPropietario<{ registro_id: string; motivo: string }>(
      `select registro_id, motivo from core.auditoria where recurso = 'cultivos.ciclos' and accion = 'crear' and registro_id = $1`,
      [cicloId],
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.total).toBe('1600.00');
    expect(ciclo).toMatchObject({ saldoInicialEn: CORTE, estado: 'en_curso' });
    expect(await filasDelAuxiliar(cicloId)).toEqual([
      { origen: 'saldo_inicial', fecha: CORTE, monto: '1500.50' },
      { origen: 'saldo_inicial', fecha: CORTE, monto: '99.50' },
    ]);
    expect(auditoria).toHaveLength(1);
  });

  it('un rubro ya cargado no se repite', async () => {
    const respuesta = await propietario.post(rutaDeSaldo(cicloId), saldo());

    expect(respuesta.cuerpo.error.codigo).toBe('saldo_inicial_del_rubro_repetido');
  });

  it('con otros movimientos del ciclo ya no se carga saldo inicial', async () => {
    const otro = await crearCicloDeMaiz(e);
    await comoPropietario(
      `insert into cultivos.costos_del_ciclo (empresa_id, ciclo_id, localidad_id, fecha, fecha_del_hecho, rubro_id, origen, origen_id, monto)
       select empresa_id, id, localidad_id, '2027-02-01', '2027-02-01', $2, 'jornales', gen_random_uuid(), 10 from cultivos.ciclos where id = $1`,
      [otro, rubroA],
    );

    const respuesta = await propietario.post(rutaDeSaldo(otro), saldo());

    expect(respuesta.cuerpo.error.codigo).toBe('saldo_inicial_con_movimientos');
  });
});

describe('permisos: crea costo contable sin documento', () => {
  const sin = async (permisos: string[], nombres: string) => {
    const usuario = await crearUsuarioConPermisos(entorno, e.cuenta, { nombres, apellidos: 'Carga', permisos });
    const nuevo = await crearCicloDeMaiz(e);
    return usuario.post(rutaDeSaldo(nuevo), saldo());
  };

  it('sin costos.ver o sin cargar-saldo-inicial responde 403', async () => {
    const sinCostos = await sin(['cultivos.ciclos.cargar-saldo-inicial'], 'SinCostos');
    const sinPermiso = await sin(['cultivos.costos.ver', 'cultivos.ciclos.editar'], 'SinCarga');

    expect([sinCostos.estado, sinPermiso.estado]).toEqual([403, 403]);
  });
});

describe('lo que Cultivos responde a Contabilidad', () => {
  it('saldos de auxiliares: el cultivo en proceso al corte y las plantaciones en formación, cada uno por su cultivo', async () => {
    const plantacion = await crearPlantacion(e);
    await propietario.post(
      rutaDeSaldo(plantacion.cicloId),
      saldo({ renglones: [{ rubroId: rubroA, monto: '700.00' }] }),
    );

    const alCorte = await preguntarACultivos(e, (operador) =>
      mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', { fecha: CORTE, proposito: 'apertura' }),
    );
    const antes = await preguntarACultivos(e, (operador) =>
      mediador.preguntarATodos(operador, 'contabilidad.saldos_de_auxiliares', {
        fecha: '2026-12-30',
        proposito: 'apertura',
      }),
    );
    const monto = (rol: string, llave: string) =>
      alCorte!.lineas.find((l) => l.rol === rol && l.llave === llave)?.montoCentavos;

    expect(monto('cultivos_en_proceso', e.anualId)).toBe(160_000);
    expect(monto('plantaciones_en_formacion', e.permanenteId)).toBe(70_000);
    expect(antes!.lineas).toEqual([]);
    expect(alCorte!.nombreDelModulo).toBe('Cultivos');
  });

  it('llaves de enlace: sus cultivos y sus localidades según el rol', async () => {
    const porRol = (
      rol: 'cultivos_en_proceso' | 'costos_agricolas_por_distribuir' | 'perdidas_agricolas' | 'proveedores',
    ) =>
      preguntarACultivos(e, (operador) => mediador.preguntarATodos(operador, 'contabilidad.llaves_de_enlace', { rol }));

    const cultivos = await porRol('cultivos_en_proceso');
    const localidades = await porRol('costos_agricolas_por_distribuir');
    const perdidas = await porRol('perdidas_agricolas');
    const otro = await porRol('proveedores');

    expect(cultivos!.map((l) => l.llave)).toContain(e.anualId);
    expect(localidades!.map((l) => l.llave)).toEqual([e.localidadId]);
    expect(perdidas!.map((l) => l.llave)).toEqual(['con_acta', 'sin_acta']);
    expect(otro).toBeNull();
  });
});

describe('lo que Cultivos responde a Empresas', () => {
  it('la revisión avisa de los ciclos que empezaron antes del inicio sin costo al corte y da los totales', async () => {
    const sinCosto = await crearCicloDeMaiz(e);

    const revision = await preguntarACultivos(e, (operador) =>
      mediador.preguntarATodos(operador, 'empresas.revisar_cierre_de_carga', {
        empresaId: operador.empresaId,
        fechaDeInicio: INICIO,
      }),
    );

    expect(revision!.hallazgos.map((h) => [h.codigo, h.nivel, h.registro?.id])).toContainEqual([
      'ciclo_sin_saldo_inicial',
      'aviso',
      sinCosto,
    ]);
    expect(revision!.cifras.find((c) => c.clave === 'total_cultivos_en_proceso')?.valor).toBe('1600.00');
    expect(revision!.cifras.find((c) => c.clave === 'total_plantaciones_en_formacion')?.valor).toBe('700.00');
    expect(revision!.ruta).toBe('/cultivos/ciclos');
  });

  it('una fecha de inicio igual o anterior a un corte se rechaza y una posterior pasa', async () => {
    const igual = await propietario.put(`/api/empresas/${e.cuenta.empresaId}/carga-inicial`, {
      fechaDeInicio: CORTE,
    });
    const posterior = await propietario.put(`/api/empresas/${e.cuenta.empresaId}/carga-inicial`, {
      fechaDeInicio: '2027-02-01',
    });

    expect(igual.estado).toBe(422);
    expect(igual.cuerpo.error.codigo).toBe('fecha_de_inicio_con_saldos_de_cultivos');
    expect(posterior.estado, JSON.stringify(posterior.cuerpo)).toBe(200);
  });
});
